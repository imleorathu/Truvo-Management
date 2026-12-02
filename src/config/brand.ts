export const BRAND = {
  name: "TRUVO",
  productName: "TRUVO Agency OS",
  colors: {
    orange: "#FA3002",
    black: "#080808",
    offWhite: "#F4F4F2",
  },
  assets: {
    fullLogo: "/brand/truvo-logo-white.svg",
    fullLogoLight: "/brand/truvo-logo-black.svg",
    markLogo: "/brand/truvo-icon-orange.svg",
    icon: "/icons/truvo-icon.png",
  },
  defaults: {
    timezone: "Asia/Colombo",
    currency: "LKR",
    workdayStartHour: 9,
    workdayStartGraceMinutes: 15,
  },
} as const;
