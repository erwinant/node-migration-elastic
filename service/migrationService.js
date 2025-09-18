import { searchWithScroll, bulkUpsert, getCustomer360ByPhoneNumbers, ensureTargetIndexExists } from "./elasticService.js";
import { mapToCustomer360Profile } from "./mapperService.js";
import { getSalesOrderById, getDealerMainDealerAndGroupDealer } from "./sqlService.js";
import fs from "fs";

const lookupData = JSON.parse(fs.readFileSync("./lookup.json", "utf8"));

export async function migrateYear(year, streams = ["H1" , "H2", "H3"]) {
  const migrationStartTime = new Date();
  console.log(`\n=== ${year} Started ===`);
  console.log(`Start Time: ${migrationStartTime.toLocaleString()}`);
  
  if (!Array.isArray(streams)) {
    streams = [streams];
  }
  
  // Ensure target index exists before starting migration
  await ensureTargetIndexExists();
  
  const startDate = `${year}-01-01`;
  const endDate = `${year}-12-31`;

  // Data retrieval phase
  const searchStartTime = new Date();
  const docs = await searchWithScroll(streams, startDate, endDate);
  const searchEndTime = new Date();

  // Data mapping phase
  const mappingStartTime = new Date();
  
  // First, extract all phone numbers and batch check existing data
  const phoneNumbers = [];
  const mappedDocsTemp = [];
  
  for (const doc of docs) {
    const mapped = mapToCustomer360Profile(doc, null);
    mappedDocsTemp.push(mapped);
    if (mapped.latestPhoneNumber) {
      phoneNumbers.push(mapped.latestPhoneNumber);
    }
  }
  
  const existingCustomersMap = await getCustomer360ByPhoneNumbers(phoneNumbers);
  
  // Now process each document with the pre-loaded existing data
  const mappedDocs = [];
  for (const mapped of mappedDocsTemp) {
    // Check existing data from pre-loaded map
    const existing = existingCustomersMap[mapped.latestPhoneNumber];
    let data;
    if (!existing) {
      data = mapped;
      // #region LastOccupationAhmCode
      if (!data.lastOccupationAhmCode && !data.lastOccupationCode && data.spk && data.spk.length > 0) {
        const mapCdb = lookupData.find(x => 
          x.SourceTable === "Pekerjaan HSO" && 
          x.SourceValue == data.lastOccupationCode && 
          (x.SourceValue2 == data.lastOccupationCodeIndustry || (x.SourceValue2 === "NULL" && data.lastOccupationCodeIndustry == null))
        );
        if (mapCdb) {
          data.lastOccupationAhmCode = mapCdb.DestinationValue;
        }
      }
      // #endregion

      // #region PartSales - Enrich with SQL data
      if (data.partsSales && mapped.partsSales && data.partsSales.length > 0) {
        for (const existingPart of data.partsSales) {
          const matchingNewPart = mapped.partsSales.find(x => x.id === existingPart.id);
          
          if (matchingNewPart && existingPart.salesOrderId) {
            try {
              const salesOrder = await getSalesOrderById(existingPart.salesOrderId);
              
              if (salesOrder) {
                const dealerInfo = await getDealerMainDealerAndGroupDealer(salesOrder.DealerId);
                
                // Enrich the matching part with sales order data
                matchingNewPart.customerName = salesOrder.CustomerName || null;
                matchingNewPart.customerPhone = salesOrder.PhoneNumber || null;
                matchingNewPart.mainDealerName = dealerInfo?.MainDealerName || null;
                matchingNewPart.groupDealerName = dealerInfo?.DealerGroupName || null;
                matchingNewPart.districtName = dealerInfo?.DistrictName || null;
                matchingNewPart.sourceOrder = salesOrder.SalesOrderType || null;
                matchingNewPart.countSparepart = salesOrder.SalesOrderDetailParts?.length || 0;
                matchingNewPart.totalPrice = salesOrder.TotalNetAmount || 0;
                matchingNewPart.catalogueColor = salesOrder.CatalogueUnitColorDescription || null;
                matchingNewPart.isCancelBilling = salesOrder.DocumentStatus === 'Cancelled' || false;
              }
            } catch (error) {
              console.error(`Error enriching PartsSales with ID ${existingPart.id}:`, error.message);
            }
          }
        }
      }
      // #endregion
    } else {
      data = existing;
      // Merge logic as before
      if (mapped.spk && mapped.spk.length > 0) {
        // H1: Merge Spk
        if (!data.spk) {
          data.spk = mapped.spk;
        } else {
          // Map data from old index (mapped.spk) to target format
          const mappedSpkCustomer = mapped.spk; // Already mapped
          for (const oldSpkData of mappedSpkCustomer) {
            const existingSpkData = data.spk.find(x => x.spkNumber === oldSpkData.spkNumber);
            if (!existingSpkData) {
              data.spk.push(oldSpkData);
            }
          }
        }
      }
      if (mapped.pkb && mapped.pkb.length > 0) {
        // H2: Merge Pkb
        if (!data.pkb) {
          data.pkb = mapped.pkb;
        } else {
          // Map data from old index (mapped.pkb) to target format
          const mappedPkbCustomer = mapped.pkb; // Already mapped
          for (const oldPkbData of mappedPkbCustomer) {
            const existingPkbData = data.pkb.find(x => x.pkbNumber === oldPkbData.pkbNumber);
            if (!existingPkbData) {
              data.pkb.push(oldPkbData);
            }
          }
        }
      }
      if (mapped.partsSales && mapped.partsSales.length > 0) {
        // H3: Merge PartsSales
        if (!data.partsSales) {
          data.partsSales = mapped.partsSales;
        } else {
          // Map data from old index (mapped.partsSales) to target format
          const mappedPartsSalesCustomer = mapped.partsSales; // Already mapped
          for (const oldPartsSalesData of mappedPartsSalesCustomer) {
            const existingPartsSalesData = data.partsSales.find(x => x.id === oldPartsSalesData.id);
            if (!existingPartsSalesData) {
              // Enrich with SQL data before adding
              if (oldPartsSalesData.salesOrderId) {
                try {
                  const salesOrder = await getSalesOrderById(oldPartsSalesData.salesOrderId);
                  
                  if (salesOrder) {
                    const dealerInfo = await getDealerMainDealerAndGroupDealer(salesOrder.DealerId);
                    
                    oldPartsSalesData.customerName = salesOrder.CustomerName || null;
                    oldPartsSalesData.customerPhone = salesOrder.PhoneNumber || null;
                    oldPartsSalesData.mainDealerName = dealerInfo?.MainDealerName || null;
                    oldPartsSalesData.groupDealerName = dealerInfo?.DealerGroupName || null;
                    oldPartsSalesData.districtName = dealerInfo?.DistrictName || null;
                    oldPartsSalesData.sourceOrder = salesOrder.SalesOrderType || null;
                    oldPartsSalesData.countSparepart = salesOrder.SalesOrderDetailParts?.length || 0;
                    oldPartsSalesData.totalPrice = salesOrder.TotalNetAmount || 0;
                    oldPartsSalesData.catalogueColor = salesOrder.CatalogueUnitColorDescription || null;
                    oldPartsSalesData.isCancelBilling = salesOrder.DocumentStatus === 'Cancelled' || false;
                  }
                } catch (error) {
                  console.error(`Error enriching PartsSales with ID ${oldPartsSalesData.id}:`, error.message);
                }
              }
              
              data.partsSales.push(oldPartsSalesData);
            }
          }
        }
      }
    }
    mappedDocs.push(data);
  }
  const mappingEndTime = new Date();

  // Bulk upsert phase
  const upsertStartTime = new Date();
  await bulkUpsert(mappedDocs);
  const upsertEndTime = new Date();
  
  // Migration summary
  const migrationEndTime = new Date();
  const totalDuration = migrationEndTime - migrationStartTime;
  
  console.log(`\n=== ${year} Completed ===`);
  console.log(`End Time: ${migrationEndTime.toLocaleString()}`);
  console.log(`Total Duration: ${totalDuration}ms (${(totalDuration / 1000).toFixed(2)} seconds)`);
  console.log(`Documents Processed: ${mappedDocs.length} docs for streams ${streams.join(", ")}`);
  console.log(`Average Processing Time: ${(totalDuration / mappedDocs.length).toFixed(2)}ms per document`);
}
