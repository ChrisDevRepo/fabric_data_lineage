# Quick Start

## 1. Try the Demo

### Admin Setup (one-time)

Your Fabric tenant admin must complete these steps:

1. **Enable unverified workloads** in Admin Portal
   Tenant settings → Additional workloads → Enable both settings:
   - "Capacity admins and contributors can add and remove additional workloads"
   - "Users can see and work with additional workloads not validated by Microsoft"
   [Documentation](https://learn.microsoft.com/en-us/fabric/admin/tenant-settings-index#additional-workloads)

2. **Build and deploy your own workload package**
   Clone this repo, build the package, and upload it to the Fabric Admin Portal.
   Follow Microsoft's guides for registering your own Entra ID application and deploying the workload:
   - [Register Entra ID application](https://learn.microsoft.com/en-us/fabric/workload-development-kit/authentication-tutorial)
   - [Deploy workload to Azure](https://learn.microsoft.com/en-us/fabric/workload-development-kit/deploy-to-azure)
   - [Upload workload package](https://learn.microsoft.com/en-us/fabric/admin/tenant-settings-index#additional-workloads)

### User Setup (in Fabric)

1. In Fabric: **+ New** → **Data Lineage** (under custom workloads)
2. Click **Refresh** in toolbar

Demo mode is enabled by default — explore the sample lineage graph.

---

## 2. Connect Your Warehouse

To visualize lineage from your Data Warehouse, follow the [setup guide](../setup/README.md).

This includes:
- Creating a SQL Database with the lineage schema
- Setting up a GraphQL API
- Configuring a data pipeline to extract metadata

---

## 3. Production Deployment

For production or internal use, clone this repo and deploy to your own Azure environment:

1. Clone: `git clone https://github.com/ChrisDevRepo/fabric_data_lineage`
2. Follow Microsoft docs to set up your own Entra app and Azure Static Web App:
   - [Register Entra ID application](https://learn.microsoft.com/en-us/fabric/workload-development-kit/authentication-tutorial)
   - [Host workload in Azure](https://learn.microsoft.com/en-us/fabric/workload-development-kit/deploy-to-azure)
