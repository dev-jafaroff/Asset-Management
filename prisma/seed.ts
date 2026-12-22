import "dotenv/config";
import { prisma } from "@/lib/prisma";
import { defaultStatuses } from "@/lib/schemas/lookup";

const companies = ["DRL", "eiLink", "EIG", "Waverity"];

const procurementCategories = [
  "Furniture",
  "Household appliances",
  "Office supplies",
];

// Icons are keys of components/assets/asset-icons.tsx.
const accessoryCategories = [
  { name: "Keyboard", icon: "keyboard" },
  { name: "Mouse", icon: "mouse" },
  { name: "Headset", icon: "headset" },
  { name: "Docking station", icon: "dock" },
  { name: "Adapter / Cable", icon: "cable" },
  { name: "Webcam", icon: "webcam" },
  { name: "Charger", icon: "charger" },
];

async function seedStatuses() {
  // Only the missing ones: a status edited in Lookup tables keeps its changes.
  for (const status of defaultStatuses) {
    await prisma.statusLabel.upsert({
      where: { name: status.name },
      update: {},
      create: status,
    });
  }
}

async function seedCompanies() {
  for (const name of companies) {
    await prisma.company.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }
}

async function seedCategories() {
  for (const category of accessoryCategories) {
    await prisma.category.upsert({
      where: { name: category.name },
      update: {},
      create: category,
    });
  }
}

async function seedProcurementCategories() {
  for (const name of procurementCategories) {
    await prisma.procurementCategory.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }
}

async function main() {
  await seedStatuses();
  await seedCompanies();
  await seedCategories();
  await seedProcurementCategories();
  console.log("Seed completed.");
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
