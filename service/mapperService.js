// Manual mapping mirip AutoMapper di C#
export function mapToCustomer360Profile(src) {
  return {
    id: src?._id ?? null, // gunakan _id dari ES untuk upsert
    ktpNo: src?._source?.identityNumber ?? null,
    customerName: src?._source?.name ?? null,
    latestPhoneNumber: src?._source?.phoneNumber ?? null,
    mostFrequentPhoneNumber: src?._source?.phoneNumber ?? null,
    lastEducationCode: src?._source?.lastEducation ?? null,
    isCustomerRO: src?._source?.isRo ?? false,
    falconID: src?._source?.falconId ?? null,
    yearBirthDate: src?._source?.dateOfBirth
      ? new Date(src._source.dateOfBirth).getFullYear()
      : 0,
    lastOccupationCode: src?._source?.occupationHso?.code?.toString() ?? null,
    lastOccupationCodeIndustry: src?._source?.occupationHso?.industry?.toString() ?? null,
    lastOccupationAhmCode: null,

    ownedVehicles: mapVehicle(src?._source?.vehicles) ?? [],
    customerContacts: src?._source?.customerContacts?.map(mapContact) ?? [],
    customerAddresses: src?._source?.customerAddresses?.map(mapAddress) ?? [],

    spk: src?._source?.spk?.map(mapSpk) ?? [],
    pkb: src?._source?.pkb?.map(mapPkb) ?? [],
    partsSales: src?._source?.prsl?.map(mapPrsl) ?? [],
    migrateBy: 'node-migration-script',
  };
}

// ============================
// Detail Mapper Functions
// ============================

function mapAddress(src) {
  return {
    villageCode: src?.village?.villageCode ?? null,
    villageName: src?.village?.villageName ?? null,
    subDistrictCode: src?.subDistrict?.subDistrictCode ?? null,
    subDistrictName: src?.subDistrict?.subDistrictName ?? null,
    districtCode: src?.district?.districtCode ?? null,
    districtName: src?.district?.districtName ?? null,
    provinceCode: src?.province?.provinceCode ?? null,
    provinceName: src?.province?.provinceName ?? null
  };
}

function mapContact(src) {
  return {
    contactValue: src?.value ?? null,
    isActive: src?.isDefault ?? false
  };
}

function mapVehicle(vehicles) {
  if (!vehicles || !Array.isArray(vehicles)) return [];
  
  return vehicles.map(src => ({
    engineNo: src?.engineNo ?? null,
    frameNo: src?.frameNumber ?? null,
    unitTypeCode: src?.unitType ?? null
  }));
}

function mapSpk(src) {
  return {
    act: src?.act ?? null,
    groupDealerCode: src?.dealerGroupCode ?? null,
    spkNumber: src?.number ?? null,
    spkDate: src?.transactionDate ?? null,
    billingNumber: src?.billingNo ?? null,
    transactionDate: src?.billingDate ?? null,
    salesmanName: src?.salesman ?? null,
    totalUnitSales: src?.spkUnitDetail?.length ?? 0,
    transactionPurpose: src?.spkMop?.transactionPurpose ?? null,
    mopType: src?.spkMop?.mopType ?? null,
    companyName: src?.spkMop?.companyName ?? null,
    companyAddress: src?.spkMop?.companyAddress ?? null,
    companyPhone: src?.spkMop?.companyPhone ?? null,
    companyEmail: src?.spkMop?.companyEmail ?? null,
    spkUnitDetail: src?.spkUnitDetail?.map(mapSpkUnitDetail) ?? []
  };
}

function mapSpkUnitDetail(src) {
  return {
    engineNumber: src?.engineNo ?? null,
    frameNumber: src?.frameNo ?? null,
    latestFinCoyCode: src?.financeCompanyAhmCode ?? null,
    latestFinCoyName: src?.financeCompanyName ?? null,
    deliverytoCustomerDate: src?.purchaseDate ?? null,
    catalogueUnitColorHexCode: src?.catalogueUnitColorHex1 ?? null,
    proposalLeasings: src?.proposalLeasing ?? null
  };
}

function mapPkb(src) {
  return {
    act: src?.act ?? null,
    pkbNumber: src?.number ?? null,
    pkbCreatedTime: src?.transactionDate ?? null,
    pkbCompletedTime: src?.completedDate ?? null,
    status: src?.documentStatus ?? null,
    catalogueColor: src?.unitColor ?? null,
    groupDealerCode: src?.dealerGroupCode ?? null,
    dealerPembelian: src?.dealerSales ?? null,
    billingTime: src?.transactionDate ?? null,
    jobs: src?.job?.map(mapJob) ?? [],
    pkbVehicleData: src?.pkbVehicleDetail ?? null,
    isCancelBilling: false
  };
}

function mapJob(src) {
  return {
    workCategoryName: src?.workCategoryDescription ?? null,
    workTypeName: src?.workTypeDescription ?? null,
    workTaskName: src?.workTaskDescription ?? null,
    pricePerWorkTask: src?.price ?? null,
    parts: src?.parts?.map(mapJobPart) ?? []
  };
}

function mapJobPart(src) {
  return {
    partName: src?.name ?? null,
    uoM: src?.uom ?? null,
    price: src?.price ?? null
  };
}

function mapPrsl(src) {
  return {
    id: src?.id ?? null,
    act: src?.act ?? null,
    documentNumber: src?.number ?? null,
    catalogueType: src?.unitType ?? null,
    parts: src?.parts?.map(mapPrslPart) ?? []
  };
}

function mapPrslPart(src) {
  return {
    partName: src?.name ?? null,
    uoM: src?.uom ?? null,
    qty: src?.qty ?? null
  };
}
