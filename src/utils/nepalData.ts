/**
 * Nepal Provinces, Districts, and Municipalities data
 */

export const NEPAL_PROVINCES = [
  'Province 1',
  'Province 2',
  'Bagmati Province',
  'Gandaki Province',
  'Lumbini Province',
  'Karnali Province',
  'Sudurpashchim Province',
];

export const NEPAL_DISTRICTS: Record<string, string[]> = {
  'Province 1': [
    'Bhojpur', 'Dhankuta', 'Ilam', 'Jhapa', 'Khotang', 'Morang', 'Okhaldhunga',
    'Panchthar', 'Sankhuwasabha', 'Solukhumbu', 'Sunsari', 'Taplejung', 'Terhathum', 'Udayapur'
  ],
  'Province 2': [
    'Bara', 'Dhanusha', 'Mahottari', 'Parsa', 'Rautahat', 'Saptari', 'Sarlahi', 'Siraha'
  ],
  'Bagmati Province': [
    'Bhaktapur', 'Chitwan', 'Dhading', 'Dolakha', 'Kathmandu', 'Kavrepalanchok',
    'Lalitpur', 'Makwanpur', 'Nuwakot', 'Ramechhap', 'Rasuwa', 'Sindhuli', 'Sindhupalchok'
  ],
  'Gandaki Province': [
    'Baglung', 'Gorkha', 'Kaski', 'Lamjung', 'Manang', 'Mustang', 'Myagdi',
    'Nawalpur', 'Parbat', 'Syangja', 'Tanahu'
  ],
  'Lumbini Province': [
    'Arghakhanchi', 'Banke', 'Bardiya', 'Dang', 'Gulmi', 'Kapilvastu', 'Palpa',
    'Parasi', 'Pyuthan', 'Rolpa', 'Rukum East', 'Rupandehi'
  ],
  'Karnali Province': [
    'Dailekh', 'Dolpa', 'Humla', 'Jajarkot', 'Jumla', 'Kalikot', 'Mugu',
    'Rukum West', 'Salyan', 'Surkhet'
  ],
  'Sudurpashchim Province': [
    'Achham', 'Baitadi', 'Bajhang', 'Bajura', 'Dadeldhura', 'Darchula', 'Doti',
    'Kailali', 'Kanchanpur'
  ],
};

export const NEPAL_MUNICIPALITIES: Record<string, string[]> = {
  'Kathmandu': [
    'Kathmandu Metropolitan City', 'Kirtipur Municipality', 'Budhanilkantha Municipality',
    'Tarakeshwar Municipality', 'Tokha Municipality', 'Chandragiri Municipality',
    'Dakshinkali Municipality', 'Nagarkot Municipality', 'Kageshwori Manohara Municipality',
    'Shankharapur Municipality', 'Tarkeshwar Municipality'
  ],
  'Lalitpur': [
    'Lalitpur Metropolitan City', 'Mahalaxmi Municipality', 'Godawari Municipality',
    'Konjyosom Rural Municipality', 'Bagmati Rural Municipality', 'Mahankal Rural Municipality'
  ],
  'Bhaktapur': [
    'Bhaktapur Municipality', 'Madhyapur Thimi Municipality', 'Changunarayan Municipality',
    'Suryabinayak Municipality'
  ],
  // Add more as needed - this is a sample
};

// Get districts for a province
export function getDistrictsForProvince(province: string): string[] {
  return NEPAL_DISTRICTS[province] || [];
}

// Get municipalities for a district (simplified - in production, this would be more comprehensive)
export function getMunicipalitiesForDistrict(district: string): string[] {
  return NEPAL_MUNICIPALITIES[district] || [
    `${district} Municipality`,
    `${district} Rural Municipality`,
  ];
}
