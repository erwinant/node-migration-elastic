import { Client } from "@elastic/elasticsearch";
import { config } from "../config/conf.js";

const client = new Client({ node: config.elastic.node, auth: config.elastic.auth });

export async function ensureTargetIndexExists() {
  try {
    const indexExists = await client.indices.exists({ index: config.elastic.targetIndex });
    
    if (!indexExists) {
      await client.indices.create({
        index: config.elastic.targetIndex,
        body: {
          mappings: {
            properties: {
              id: { type: "keyword" },
              LatestPhoneNumber: { type: "keyword" },
              CustomerName: { type: "text", fields: { keyword: { type: "keyword" } } },
              CustomerNo: { type: "keyword" },
              IdentityNumber: { type: "keyword" },
              DateOfBirth: { type: "date" },
              Gender: { type: "keyword" },
              Religion: { type: "keyword" },
              Citizenship: { type: "keyword" },
              LastEducation: { type: "keyword" },
              OccupationCode: { type: "keyword" },
              OccupationDescription: { type: "text" },
              LastUsed: { type: "date" },
              CreatedTime: { type: "date" },
              
              // SPK data
              SpkData: {
                type: "nested",
                properties: {
                  spkId: { type: "keyword" },
                  number: { type: "keyword" },
                  transactionDate: { type: "date" },
                  billingDate: { type: "date" },
                  statusSpk: { type: "keyword" },
                  customerName: { type: "keyword" },
                  dealerName: { type: "keyword" },
                  productType: { type: "keyword" },
                  frameNo: { type: "keyword" },
                  engineNo: { type: "keyword" }
                }
              },
              
              // PKB data
              PkbData: {
                type: "nested",
                properties: {
                  pkbId: { type: "keyword" },
                  transactionDate: { type: "date" },
                  serviceType: { type: "keyword" },
                  dealerName: { type: "keyword" }
                }
              },
              
              // Parts Sales data
              PartsSalesData: {
                type: "nested",
                properties: {
                  prslId: { type: "keyword" },
                  transactionDate: { type: "date" },
                  partName: { type: "keyword" },
                  dealerName: { type: "keyword" }
                }
              },
              
              // Address data
              CustomerAddresses: {
                type: "nested",
                properties: {
                  addressType: { type: "keyword" },
                  street: { type: "text" },
                  village: { type: "keyword" },
                  district: { type: "keyword" },
                  city: { type: "keyword" },
                  province: { type: "keyword" },
                  postalCode: { type: "keyword" }
                }
              },
              
              // Vehicles data
              Vehicles: {
                type: "nested",
                properties: {
                  unitType: { type: "keyword" },
                  frameNumber: { type: "keyword" },
                  engineNo: { type: "keyword" },
                  productionYear: { type: "integer" },
                  colorCode: { type: "keyword" }
                }
              }
            }
          },
          settings: {
            number_of_shards: 1,
            number_of_replicas: 1
          }
        }
      });
    }
  } catch (error) {
    console.error("Error ensuring target index exists:", error);
    throw error;
  }
}

function buildFilters(streams, startDate, endDate) {
  const filters = [];
  for (const stream of streams) {
    switch (stream) {
      case "H1": // SPK
        filters.push({
          nested: {
            path: "spk",
            query: {
              bool: {
                must: [
                  {
                    range: {
                      "spk.transactionDate": { gte: startDate, lte: endDate }
                    }
                  },
                  {
                    term: { "spk.statusSpk.keyword": "BILLED" }
                  }
                ]
              }
            }
          }
        });
        break;
      case "H2": // PKB
        filters.push({
          nested: {
            path: "pkb",
            query: {
              range: {
                "pkb.transactionDate": { gte: startDate, lte: endDate }
              }
            }
          }
        });
        break;
      case "H3": // PRSL
        filters.push({
          nested: {
            path: "prsl",
            query: {
              range: {
                "prsl.transactionDate": { gte: startDate, lte: endDate }
              }
            }
          }
        });
        break;
      default:
        throw new Error(`Unknown stream: ${stream}`);
    }
  }
  return filters;
}

export async function searchWithScroll(streams, startDate, endDate) {
  try {
    const filters = buildFilters(streams, startDate, endDate);

    const results = [];
    let response = await client.search({
      index: config.elastic.sourceIndex,
      scroll: config.elastic.scrollTimeout,
      size: config.elastic.scrollSize,
      body: {
        query: filters.length === 1 ? filters[0] : { bool: { should: filters } },
        sort: [{ "id.keyword": "asc" }]
      }
    });

    while (response.hits && response.hits.hits && response.hits.hits.length) {
      results.push(...response.hits.hits);

      response = await client.scroll({
        scroll_id: response._scroll_id,
        scroll: config.elastic.scrollTimeout
      });
    }

    return results;
  } catch (error) {
    console.error("Error in searchWithScroll:", error);
    throw error;
  }
}

export async function bulkUpsert(docs) {
  try {
    if (!docs.length) return;

    const body = docs.flatMap(doc => [
      { index: { _index: config.elastic.targetIndex, _id: doc.id } },
      doc
    ]);

    const bulkResponse = await client.bulk({ refresh: true, body });

    if (bulkResponse.errors) {
      console.error("Bulk upsert errors:", bulkResponse);
    }
  } catch (error) {
    console.error("Error in bulkUpsert:", error);
    throw error;
  }
}export async function getCustomer360ByPhoneNo(phoneNumber) {
  try {
    if (!phoneNumber) return null;

    const response = await client.search({
      index: config.elastic.targetIndex,
      body: {
        query: {
          match: { latestPhoneNumber: phoneNumber }
        },
        size: 1
      }
    });

    return response.hits && response.hits.hits && response.hits.hits.length > 0 ? response.hits.hits[0]._source : null;
  } catch (error) {
    console.error("Error in getCustomer360ByPhoneNo:", error);
    throw error;
  }
}

export async function getCustomer360ByPhoneNumbers(phoneNumbers) {
  try {
    if (!phoneNumbers || phoneNumbers.length === 0) return {};

    // Remove duplicates and null/empty values
    const uniquePhoneNumbers = [...new Set(phoneNumbers.filter(phone => phone && phone.trim()))];
    
    if (uniquePhoneNumbers.length === 0) return {};

    const response = await client.search({
      index: config.elastic.targetIndex,
      body: {
        query: {
          terms: { latestPhoneNumber: uniquePhoneNumbers }
        },
        size: uniquePhoneNumbers.length
      }
    });

    // Create a map of phoneNumber -> customer data
    const customerMap = {};
    if (response.hits && response.hits.hits) {
      response.hits.hits.forEach(hit => {
        const customer = hit._source;
        if (customer.latestPhoneNumber) {
          customerMap[customer.latestPhoneNumber] = customer;
        }
      });
    }

    return customerMap;
  } catch (error) {
    console.error("Error in getCustomer360ByPhoneNumbers:", error);
    throw error;
  }
}

// Utility function untuk testing - menghapus target index
export async function deleteTargetIndex() {
  try {
    const indexExists = await client.indices.exists({ index: config.elastic.targetIndex });
    
    if (indexExists) {
      await client.indices.delete({ index: config.elastic.targetIndex });
    }
  } catch (error) {
    console.error("Error deleting target index:", error);
    throw error;
  }
}
