// Curated locations, not live vacancy counts. Keep country ordering independent of hiring trends.
export const TECH_CITIES: Record<string, string[]> = {
  India: [
    "Bengaluru",
    "Hyderabad",
    "Pune",
    "Mumbai",
    "Delhi",
    "Gurugram",
    "Noida",
    "Chennai",
    "Kolkata",
    "Ahmedabad",
    "Kochi",
    "Coimbatore",
    "Indore",
    "Jaipur",
    "Chandigarh",
    "Thiruvananthapuram",
  ],
  "United States": [
    "San Francisco",
    "New York",
    "Seattle",
    "Austin",
    "Boston",
    "San Jose",
    "Los Angeles",
    "Chicago",
    "Denver",
    "Atlanta",
    "Raleigh",
  ],
  "United Kingdom": [
    "London",
    "Cambridge",
    "Manchester",
    "Edinburgh",
    "Bristol",
  ],
  Canada: ["Toronto", "Vancouver", "Montreal", "Ottawa", "Waterloo"],
  Germany: ["Berlin", "Munich", "Hamburg", "Frankfurt", "Stuttgart"],
  Netherlands: ["Amsterdam", "Eindhoven", "Rotterdam", "Utrecht"],
  France: ["Paris", "Lyon", "Toulouse"],
  Spain: ["Barcelona", "Madrid", "Valencia"],
  Ireland: ["Dublin", "Cork", "Galway"],
  Sweden: ["Stockholm", "Gothenburg", "Malmö"],
  Switzerland: ["Zurich", "Lausanne", "Geneva"],
  Poland: ["Warsaw", "Kraków", "Wrocław"],
  Portugal: ["Lisbon", "Porto"],
  Australia: ["Sydney", "Melbourne", "Brisbane", "Perth"],
  "New Zealand": ["Auckland", "Wellington"],
  Singapore: ["Singapore"],
  Japan: ["Tokyo", "Osaka", "Fukuoka"],
  "South Korea": ["Seoul", "Busan"],
  China: ["Beijing", "Shanghai", "Shenzhen", "Hangzhou"],
  "United Arab Emirates": ["Dubai", "Abu Dhabi"],
  Israel: ["Tel Aviv", "Haifa"],
  Brazil: ["São Paulo", "Rio de Janeiro", "Florianópolis"],
  Mexico: ["Mexico City", "Guadalajara", "Monterrey"],
  Nigeria: ["Lagos", "Abuja"],
  "South Africa": ["Cape Town", "Johannesburg"],
  Kenya: ["Nairobi"],
  Indonesia: ["Jakarta", "Bandung"],
  Malaysia: ["Kuala Lumpur", "Penang"],
  Vietnam: ["Ho Chi Minh City", "Hanoi", "Da Nang"],
  Philippines: ["Manila", "Cebu"],
  Pakistan: ["Karachi", "Lahore", "Islamabad"],
  Bangladesh: ["Dhaka"],
};
export const EMPLOYMENT_TYPES = [
  "Full-time",
  "Internship",
  "Contract",
  "Part-time",
] as const;
export const WORK_MODES = ["Remote", "Hybrid", "On-site"] as const;
export const SOURCE_GROUPS = {
  "Job platforms": [
    "LinkedIn",
    "Naukri",
    "Indeed",
    "Wellfound",
    "Glassdoor",
    "Internshala",
    "Instahyre",
    "Cutshort",
  ],
  "Direct applications": [
    "Company website",
    "Career portal",
    "Campus placement",
  ],
  "People & communities": [
    "Referral",
    "Recruiter outreach",
    "Cold outreach",
    "WhatsApp channels",
    "Telegram channels",
    "Discord community",
  ],
  Other: ["Other"],
};
export function locationGroups(country: string) {
  const local = (TECH_CITIES[country] || []).map(
    (city) => `${city}, ${country}`,
  );
  const global = Object.entries(TECH_CITIES)
    .filter(([name]) => name !== country)
    .flatMap(([name, cities]) => cities.map((city) => `${city}, ${name}`));
  return { local, global };
}
