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

// Icons of the asset categories brought over from Snipe-IT. They are not
// created here, only given an icon where they exist and have none yet.
const assetCategoryIcons = [
  { name: "Monitors", icon: "monitor" },
  { name: "Network Devices", icon: "switch" },
  { name: "Personal Computers", icon: "laptop" },
  { name: "Printers", icon: "printer" },
  { name: "Servers", icon: "server" },
  { name: "Storages", icon: "hard-drive" },
  { name: "TV", icon: "tv" },
  { name: "UPS", icon: "ups" },
  { name: "Video Conferencing System", icon: "speaker" },
  { name: "WorkStations", icon: "desktop" },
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
  // Only an empty icon is filled: one picked in Lookup tables stays.
  for (const { name, icon } of [
    ...accessoryCategories,
    ...assetCategoryIcons,
  ]) {
    await prisma.category.updateMany({
      where: { name, icon: null },
      data: { icon },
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
