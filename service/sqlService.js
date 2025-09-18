import sql from "mssql";
import { config } from "../config/conf.js";

let pool;

export async function getSqlPool() {
  if (!pool) {
    pool = await sql.connect(config.sqlServer);
  }
  return pool;
}

export async function getCustomerDetails(identityNumber) {
  const pool = await getSqlPool();
  const result = await pool
    .request()
    .input("IdentityNumber", sql.VarChar, identityNumber)
    .query(`
      SELECT TOP 1 *
      FROM CustomerDetails
      WHERE IdentityNumber = @IdentityNumber
    `);

  return result.recordset[0] || null;
}

export async function getSalesOrderById(id) {
    console.log(`Fetching SalesOrder by ID: ${id}`);
  const pool = await getSqlPool();

  const salesOrderQuery = `
    SELECT so.Id, so.Division, so.DealerId, d.DealerName, so.SalesOrderType,
           so.DocumentNumber, so.DocumentDate, so.DocumentStatus, 
           so.TotalNetAmount,
           cv.CatalogueUnitColorCode, cv.UnitTypeCode, cv.CatalogueUnitColorDescription,
           ci.CustomerId, ci.PhoneNumber, ci.CustomerName,
           a.DistrictId, dist.DistrictCode,
           bs.Id AS BillingId, bs.DocumentDate AS BillingDocumentDate, 
           bs.TotalDiscount, bs.TotalTotalInclVAT
    FROM SalesOrder so
    LEFT JOIN Dealer d ON so.DealerId = d.Id
    LEFT JOIN SalesOrderCustomerVehicle cv ON so.Id = cv.SalesOrderId
    LEFT JOIN SalesOrderCustomerInformation ci ON so.Id = ci.SalesOrderId
    LEFT JOIN SalesOrderCustomerAddress a ON ci.Id = a.CustomerInformationId
    LEFT JOIN District dist ON a.DistrictId = dist.Id
    LEFT JOIN BillingSales bs ON so.Id = bs.SalesOrderId
    WHERE so.Id = @id
  `;

  const salesOrderResult = await pool.request()
    .input("id", sql.UniqueIdentifier, id)
    .query(salesOrderQuery);

  const partsQuery = `
    SELECT Id, CatalogueId, CatalogueCode, CatalogueName, UOM,
           Quantity, IssueQuantity, Price, TotalPrice,
           IsIndent, IndentReferenceNumber, IndentReferenceType, GroupCategoryCode
    FROM SalesOrderDetailParts
    WHERE SalesOrderId = @id
  `;

  const partsResult = await pool.request()
    .input("id", sql.UniqueIdentifier, id)
    .query(partsQuery);

  const salesOrder = salesOrderResult.recordset[0] || null;
  if (salesOrder) {
    salesOrder.SalesOrderDetailParts = partsResult.recordset;
  }

  return salesOrder;
}

export async function getDealerMainDealerAndGroupDealer(dealerId) {
  const pool = await getSqlPool();

  const query = `
    SELECT d.Id, d.DealerName, d.DealerGroupCode, d.DealerGroupName,
           d.MainDealerName, dist.DistrictName
    FROM Dealer d
    LEFT JOIN District dist ON d.DistrictId = dist.Id
    WHERE d.Id = @dealerId
  `;

  const result = await pool.request()
    .input("dealerId", sql.UniqueIdentifier, dealerId)
    .query(query);

  const dealer = result.recordset[0];
  if (dealer) {
    return {
      MainDealerName: dealer.MainDealerName,
      DealerGroupName: dealer.DealerGroupName,
      DistrictName: dealer.DistrictName
    };
  }

  return null;
}
