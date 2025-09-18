export const config = {
  elastic: {
    node: "https://elasticsearch-pre.star.astra.co.id", // ganti sesuai env
    auth: {
      username: "elastic", // ganti dengan credentials yang sesuai
      password: "password" // ganti dengan credentials yang sesuai
    },
    sourceIndex: "customer_relation_management",
    targetIndex: "customer360_profile_new",
    scrollTimeout: "2m",
    scrollSize: 1000
  },
  sqlServer: {
    user: "KuI2_350i7ANohGx",
    password: "qgTtLTai%oAW0TiJ",
    server: "hsostardevsea.database.windows.net",
    database: "STAR.BackEnd.Order.Service",
    port: 1433,
    options: {
      encrypt: true,
      trustServerCertificate: true
    }
  }
};
