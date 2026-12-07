import { Country, State, City } from "country-state-city";

export const QUALIFICATION_OPTIONS = [
  "MBBS",
  "MD",
  "MS",
  "DGO",
  "DNB",
  "BAMS",
  "BHMS",
  "BDS",
  "MDS",
  "PhD",
  "MD (General Medicine)",
] as const;

export const LANGUAGE_OPTIONS = [
  "English",
  "Hindi",
  "Marathi",
  "Tamil",
  "Telugu",
  "Kannada",
  "Malayalam",
  "Bengali",
  "Gujarati",
  "Punjabi",
  "Urdu",
  "Odia",
  "Assamese",
  "Konkani",
  "Kashmiri",
  "Nepali",
  "French",
  "Arabic",
  "Spanish",
] as const;

export const DOCTOR_SERVICES_MASTER = [
  "General Medical Consultation",
  "Preventive Health Checkup",
  "Follow-up Consultation",
  "Prescription Renewal",
  "Women's Wellness & Screening",
  "Antenatal & Postnatal Care",
  "PCOS / Hormonal Management",
  "Dermatology & Skin Care",
  "Mental Health Counseling",
  "Pediatric Care",
  "Nutrition & Diet Counseling",
  "Second Medical Opinion",
] as const;

export const WEEKDAYS = [
  { key: "MONDAY", label: "Monday", dayOfWeek: 1 },
  { key: "TUESDAY", label: "Tuesday", dayOfWeek: 2 },
  { key: "WEDNESDAY", label: "Wednesday", dayOfWeek: 3 },
  { key: "THURSDAY", label: "Thursday", dayOfWeek: 4 },
  { key: "FRIDAY", label: "Friday", dayOfWeek: 5 },
  { key: "SATURDAY", label: "Saturday", dayOfWeek: 6 },
  { key: "SUNDAY", label: "Sunday", dayOfWeek: 0 },
] as const;

export type CountryLocationData = {
  name: string;
  code: string;
  pincodePattern: RegExp;
  pincodeHint: string;
  states: Record<string, string[]>;
};

export const LOCATION_DATA: CountryLocationData[] = [
  {
    name: "India",
    code: "IN",
    pincodePattern: /^\d{6}$/,
    pincodeHint: "6-digit PIN code (e.g. 400001)",
    states: {
      "Andhra Pradesh": ["Visakhapatnam", "Vijayawada", "Guntur", "Tirupati", "Kakinada"],
      "Assam": ["Guwahati", "Silchar", "Dibrugarh", "Jorhat"],
      "Bihar": ["Patna", "Gaya", "Bhagalpur", "Muzaffarpur"],
      "Chandigarh": ["Chandigarh"],
      "Chhattisgarh": ["Raipur", "Bhilai", "Bilaspur"],
      "Delhi": ["New Delhi", "Central Delhi", "South Delhi", "North Delhi", "East Delhi", "West Delhi"],
      "Goa": ["Panaji", "Margao", "Vasco da Gama"],
      "Gujarat": ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Gandhinagar"],
      "Haryana": ["Gurugram", "Faridabad", "Panipat", "Ambala", "Karnal"],
      "Himachal Pradesh": ["Shimla", "Dharamshala", "Solan", "Mandi"],
      "Jammu and Kashmir": ["Srinagar", "Jammu", "Anantnag"],
      "Jharkhand": ["Ranchi", "Jamshedpur", "Dhanbad"],
      "Karnataka": ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi", "Belagavi"],
      "Kerala": ["Kochi", "Thiruvananthapuram", "Kozhikode", "Thrissur"],
      "Madhya Pradesh": ["Bhopal", "Indore", "Jabalpur", "Gwalior", "Ujjain"],
      "Maharashtra": ["Mumbai", "Pune", "Nagpur", "Thane", "Nashik", "Aurangabad"],
      "Odisha": ["Bhubaneswar", "Cuttack", "Rourkela", "Puri"],
      "Punjab": ["Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Mohali"],
      "Rajasthan": ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer"],
      "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem"],
      "Telangana": ["Hyderabad", "Warangal", "Nizamabad", "Karimnagar"],
      "Uttar Pradesh": ["Lucknow", "Noida", "Ghaziabad", "Kanpur", "Varanasi", "Agra", "Prayagraj"],
      "Uttarakhand": ["Dehradun", "Haridwar", "Nainital", "Rishikesh"],
      "West Bengal": ["Kolkata", "Howrah", "Siliguri", "Durgapur"],
    },
  },
  {
    name: "United States",
    code: "US",
    pincodePattern: /^\d{5}(-\d{4})?$/,
    pincodeHint: "5-digit ZIP code (e.g. 10001)",
    states: {
      "California": ["Los Angeles", "San Francisco", "San Diego", "San Jose"],
      "New York": ["New York City", "Buffalo", "Rochester", "Albany"],
      "Texas": ["Houston", "Austin", "Dallas", "San Antonio"],
      "Washington": ["Seattle", "Bellevue", "Tacoma"],
    },
  },
  {
    name: "United Kingdom",
    code: "UK",
    pincodePattern: /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i,
    pincodeHint: "UK postcode (e.g. SW1A 1AA)",
    states: {
      "England": ["London", "Manchester", "Birmingham", "Leeds"],
      "Scotland": ["Edinburgh", "Glasgow", "Aberdeen"],
      "Wales": ["Cardiff", "Swansea"],
    },
  },
  {
    name: "United Arab Emirates",
    code: "UAE",
    pincodePattern: /^[A-Za-z0-9\s-]{3,10}$/,
    pincodeHint: "Postal / PO Box code",
    states: {
      "Dubai": ["Dubai"],
      "Abu Dhabi": ["Abu Dhabi", "Al Ain"],
      "Sharjah": ["Sharjah"],
    },
  },
  {
    name: "Singapore",
    code: "SG",
    pincodePattern: /^\d{6}$/,
    pincodeHint: "6-digit postal code (e.g. 238801)",
    states: {
      "Central Region": ["Singapore"],
      "East Region": ["Tampines", "Bedok"],
      "West Region": ["Jurong East", "Clementi"],
    },
  },
];

const KARNATAKA_DISTRICTS = [
  "Bengaluru Urban",
  "Bengaluru Rural",
  "Mysuru",
  "Mangaluru",
  "Hubballi-Dharwad",
  "Belagavi",
  "Shivamogga",
  "Tumakuru",
  "Ballari",
  "Vijayapura",
  "Kalaburagi",
  "Davanagere",
  "Hassan",
  "Udupi",
  "Chikkamagaluru",
  "Kodagu",
  "Kolar",
  "Mandya",
  "Ramanagara",
  "Chitradurga",
  "Raichur",
  "Yadgir",
  "Bagalkot",
  "Gadag",
  "Haveri",
  "Koppal",
  "Uttara Kannada",
  "Chamarajanagar",
  "Bidar",
];

const PINCODE_PATTERNS: Record<string, { pattern: RegExp; hint: string }> = {
  IN: { pattern: /^[1-9][0-9]{5}$/, hint: "6-digit PIN code (e.g. 560001)" },
  US: { pattern: /^\d{5}(-\d{4})?$/, hint: "5-digit ZIP code (e.g. 10001)" },
  GB: { pattern: /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i, hint: "UK postcode (e.g. SW1A 1AA)" },
  CA: { pattern: /^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/i, hint: "Canadian postal code (e.g. M5V 2T6)" },
  AU: { pattern: /^\d{4}$/, hint: "4-digit postcode (e.g. 2000)" },
  SG: { pattern: /^\d{6}$/, hint: "6-digit postal code (e.g. 238801)" },
  AE: { pattern: /^[A-Za-z0-9\s-]{3,10}$/, hint: "Postal / PO Box code" },
};

function findCountryByName(countryName: string) {
  const target = countryName.trim().toLowerCase();
  if (!target) return undefined;
  return Country.getAllCountries().find(
    (c) => c.name.toLowerCase() === target || c.isoCode.toLowerCase() === target,
  );
}

export function getAllCountries(): { name: string; isoCode: string; phonecode: string; pincodeHint: string }[] {
  const all = Country.getAllCountries().map((c) => ({
    name: c.name,
    isoCode: c.isoCode,
    phonecode: c.phonecode.startsWith("+") ? c.phonecode : `+${c.phonecode}`,
    pincodeHint: PINCODE_PATTERNS[c.isoCode]?.hint ?? "Postal / ZIP code",
  }));
  // Keep India first, then alphabetical
  return all.sort((a, b) => {
    if (a.isoCode === "IN") return -1;
    if (b.isoCode === "IN") return 1;
    return a.name.localeCompare(b.name);
  });
}

export function getCountryPhoneMeta(countryName: string): {
  isoCode: string;
  phonecode: string;
  isIndia: boolean;
  minDigits: number;
  maxDigits: number;
} {
  const c = findCountryByName(countryName);
  const iso = c?.isoCode || "IN";
  const rawCode = c?.phonecode || "91";
  const phonecode = rawCode.startsWith("+") ? rawCode : `+${rawCode}`;
  const isIndia = iso === "IN";
  return {
    isoCode: iso,
    phonecode,
    isIndia,
    minDigits: isIndia ? 10 : 7,
    maxDigits: isIndia ? 10 : 15,
  };
}

export function getCountries(): { name: string; code: string; pincodeHint: string }[] {
  return getAllCountries().map(({ name, isoCode, pincodeHint }) => ({ name, code: isoCode, pincodeHint }));
}

export function getStates(countryName: string): string[] {
  const country = findCountryByName(countryName);
  if (!country) return [];
  return State.getStatesOfCountry(country.isoCode)
    .map((s) => s.name)
    .sort((a, b) => a.localeCompare(b));
}

export function getDistricts(countryName: string, stateName: string): string[] {
  const country = findCountryByName(countryName);
  if (!country) return [];
  const states = State.getStatesOfCountry(country.isoCode);
  const targetState = states.find(
    (s) => s.name.toLowerCase() === stateName.trim().toLowerCase() || s.isoCode.toLowerCase() === stateName.trim().toLowerCase(),
  );
  if (!targetState) return [];
  const cscCities = City.getCitiesOfState(country.isoCode, targetState.isoCode).map((c) => c.name);
  if (country.isoCode === "IN" && targetState.isoCode === "KA") {
    const merged = new Set([...KARNATAKA_DISTRICTS, ...cscCities]);
    return Array.from(merged);
  }
  return Array.from(new Set(cscCities));
}

export function validatePincodeForCountry(countryName: string, pincode: string): boolean {
  const trimmed = pincode.trim();
  if (!trimmed) return false;
  const country = findCountryByName(countryName);
  if (!country) return trimmed.length >= 3 && trimmed.length <= 12;
  const rule = PINCODE_PATTERNS[country.isoCode];
  if (rule) return rule.pattern.test(trimmed);
  return /^[A-Za-z0-9\s-]{3,12}$/.test(trimmed);
}

export function getPincodeError(countryName: string, pincode: string): string | null {
  const trimmed = pincode.trim();
  if (!trimmed) return "Pincode is required.";
  const country = findCountryByName(countryName);
  if (!country || country.isoCode === "IN") {
    if (!/^\d+$/.test(trimmed)) return "Please enter a valid Indian PIN code.";
    if (trimmed.length < 6) return "Pincode must contain exactly 6 digits.";
    if (!/^[1-9][0-9]{5}$/.test(trimmed)) return "Please enter a valid Indian PIN code.";
    return null;
  }
  if (!validatePincodeForCountry(countryName, trimmed)) {
    return "Please enter a valid postal code for the selected country.";
  }
  return null;
}

export function getPincodeHintForCountry(countryName: string): string {
  const country = findCountryByName(countryName);
  if (!country) return "Postal / ZIP code";
  return PINCODE_PATTERNS[country.isoCode]?.hint ?? "Postal / ZIP code";
}
