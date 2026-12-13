import type { KenyaRegion } from './types';

export interface KenyaCounty47 {
  code: string;
  county: string;
  region: KenyaRegion;
  capital: string;
  lat: number;
  lng: number;
  constituencies: string[];
  baselineCsoCount: number;
  baselinePeaceInitiatives: number;
  baselineResolvedDeescalations: number;
}

/**
 * Complete directory of all 47 official counties of the Republic of Kenya (001–047),
 * with projected geographic centroids, constituencies, and baseline peacebuilding presence.
 */
export const ALL_47_KENYA_COUNTIES: KenyaCounty47[] = [
  { code: '001', county: 'Mombasa', region: 'Coast', capital: 'Mombasa', lat: -4.0435, lng: 39.6682, constituencies: ['Mvita', 'Likoni', 'Kisauni', 'Changamwe', 'Nyali', 'Jomvu'], baselineCsoCount: 14, baselinePeaceInitiatives: 4, baselineResolvedDeescalations: 3 },
  { code: '002', county: 'Kwale', region: 'Coast', capital: 'Kwale', lat: -4.1816, lng: 39.4606, constituencies: ['Msambweni', 'Lungalunga', 'Matuga', 'Kinango'], baselineCsoCount: 7, baselinePeaceInitiatives: 2, baselineResolvedDeescalations: 2 },
  { code: '003', county: 'Kilifi', region: 'Coast', capital: 'Kilifi', lat: -3.5107, lng: 39.9093, constituencies: ['Kilifi North', 'Kilifi South', 'Kaloleni', 'Rabai', 'Ganze', 'Malindi', 'Magarini'], baselineCsoCount: 9, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '004', county: 'Tana River', region: 'Coast', capital: 'Hola', lat: -1.5, lng: 40.0333, constituencies: ['Garsen', 'Galole', 'Bura'], baselineCsoCount: 8, baselinePeaceInitiatives: 4, baselineResolvedDeescalations: 4 },
  { code: '005', county: 'Lamu', region: 'Coast', capital: 'Lamu', lat: -2.2696, lng: 40.9006, constituencies: ['Lamu East', 'Lamu West'], baselineCsoCount: 6, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '006', county: 'Taita Taveta', region: 'Coast', capital: 'Wundanyi', lat: -3.3161, lng: 38.485, constituencies: ['Taveta', 'Wundanyi', 'Mwatate', 'Voi'], baselineCsoCount: 5, baselinePeaceInitiatives: 2, baselineResolvedDeescalations: 1 },
  { code: '007', county: 'Garissa', region: 'North Eastern', capital: 'Garissa', lat: -0.4536, lng: 39.6401, constituencies: ['Garissa Township', 'Balambala', 'Lagdera', 'Dadaab', 'Fafi', 'Ijara'], baselineCsoCount: 11, baselinePeaceInitiatives: 5, baselineResolvedDeescalations: 4 },
  { code: '008', county: 'Wajir', region: 'North Eastern', capital: 'Wajir', lat: 1.7471, lng: 40.0573, constituencies: ['Wajir North', 'Wajir East', 'Tarbaj', 'Wajir West', 'Eldas', 'Wajir South'], baselineCsoCount: 9, baselinePeaceInitiatives: 4, baselineResolvedDeescalations: 3 },
  { code: '009', county: 'Mandera', region: 'North Eastern', capital: 'Mandera', lat: 3.9366, lng: 41.867, constituencies: ['Mandera West', 'Banissa', 'Mandera North', 'Mandera South', 'Mandera East', 'Lafey'], baselineCsoCount: 8, baselinePeaceInitiatives: 4, baselineResolvedDeescalations: 3 },
  { code: '010', county: 'Marsabit', region: 'Eastern', capital: 'Marsabit', lat: 2.3284, lng: 37.9899, constituencies: ['Moyale', 'North Horr', 'Saku', 'Laisamis'], baselineCsoCount: 9, baselinePeaceInitiatives: 4, baselineResolvedDeescalations: 3 },
  { code: '011', county: 'Isiolo', region: 'Eastern', capital: 'Isiolo', lat: 0.3556, lng: 37.5833, constituencies: ['Isiolo North', 'Isiolo South', 'Garbatulla', 'Merti'], baselineCsoCount: 10, baselinePeaceInitiatives: 4, baselineResolvedDeescalations: 3 },
  { code: '012', county: 'Meru', region: 'Eastern', capital: 'Meru', lat: 0.0463, lng: 37.6559, constituencies: ['Igembe South', 'Igembe Central', 'Igembe North', 'Tigania West', 'Tigania East', 'North Imenti', 'Buuri', 'Central Imenti', 'South Imenti'], baselineCsoCount: 8, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '013', county: 'Tharaka-Nithi', region: 'Eastern', capital: 'Chuka', lat: -0.2965, lng: 37.7238, constituencies: ['Maara', 'Chuka/Igambang’ombe', 'Tharaka'], baselineCsoCount: 5, baselinePeaceInitiatives: 2, baselineResolvedDeescalations: 1 },
  { code: '014', county: 'Embu', region: 'Eastern', capital: 'Embu', lat: -0.5388, lng: 37.4596, constituencies: ['Manyatta', 'Runyenjes', 'Mbeere South', 'Mbeere North'], baselineCsoCount: 6, baselinePeaceInitiatives: 2, baselineResolvedDeescalations: 2 },
  { code: '015', county: 'Kitui', region: 'Eastern', capital: 'Kitui', lat: -1.367, lng: 38.0106, constituencies: ['Mwingi North', 'Mwingi West', 'Mwingi Central', 'Kitui West', 'Kitui Rural', 'Kitui Central', 'Kitui East', 'Kitui South'], baselineCsoCount: 7, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '016', county: 'Machakos', region: 'Eastern', capital: 'Machakos', lat: -1.5177, lng: 37.2634, constituencies: ['Masinga', 'Yatta', 'Kangundo', 'Matungulu', 'Kathiani', 'Mavoko', 'Machakos Town', 'Mwala'], baselineCsoCount: 8, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '017', county: 'Makueni', region: 'Eastern', capital: 'Wote', lat: -1.8041, lng: 37.6203, constituencies: ['Mbooni', 'Kilome', 'Kaiti', 'Makueni', 'Kibwezi West', 'Kibwezi East'], baselineCsoCount: 6, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '018', county: 'Nyandarua', region: 'Central', capital: 'Ol Kalou', lat: -0.1804, lng: 36.523, constituencies: ['Kinangop', 'Kipipiri', 'Ol Kalou', 'Ol Jorok', 'Ndaragwa'], baselineCsoCount: 5, baselinePeaceInitiatives: 2, baselineResolvedDeescalations: 1 },
  { code: '019', county: 'Nyeri', region: 'Central', capital: 'Nyeri', lat: -0.4167, lng: 36.95, constituencies: ['Tetu', 'Kieni', 'Mathira', 'Othaya', 'Mukurweini', 'Nyeri Town'], baselineCsoCount: 9, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '020', county: 'Kirinyaga', region: 'Central', capital: 'Kerugoya', lat: -0.6591, lng: 37.3827, constituencies: ['Mwea', 'Gichugu', 'Ndia', 'Kirinyaga Central'], baselineCsoCount: 5, baselinePeaceInitiatives: 2, baselineResolvedDeescalations: 1 },
  { code: '021', county: 'Murang’a', region: 'Central', capital: 'Murang’a', lat: -0.7839, lng: 37.04, constituencies: ['Kangema', 'Mathioya', 'Kiharu', 'Kigumo', 'Maragwa', 'Kandara', 'Gatanga'], baselineCsoCount: 6, baselinePeaceInitiatives: 2, baselineResolvedDeescalations: 2 },
  { code: '022', county: 'Kiambu', region: 'Central', capital: 'Kiambu', lat: -1.1714, lng: 36.8356, constituencies: ['Gatundu South', 'Gatundu North', 'Juja', 'Thika Town', 'Ruiru', 'Githunguri', 'Kiambu', 'Kiambaa', 'Kabete', 'Kikuyu', 'Limuru', 'Lari'], baselineCsoCount: 10, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '023', county: 'Turkana', region: 'Rift Valley', capital: 'Lodwar', lat: 3.119, lng: 35.597, constituencies: ['Turkana North', 'Turkana West', 'Turkana Central', 'Loima', 'Turkana South', 'Turkana East'], baselineCsoCount: 11, baselinePeaceInitiatives: 5, baselineResolvedDeescalations: 4 },
  { code: '024', county: 'West Pokot', region: 'Rift Valley', capital: 'Kapenguria', lat: 1.621, lng: 35.111, constituencies: ['Kapenguria', 'Sigor', 'Kacheliba', 'Pokot South'], baselineCsoCount: 8, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 3 },
  { code: '025', county: 'Samburu', region: 'Rift Valley', capital: 'Maralal', lat: 1.215, lng: 36.945, constituencies: ['Samburu West', 'Samburu North', 'Samburu East'], baselineCsoCount: 7, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '026', county: 'Trans Nzoia', region: 'Rift Valley', capital: 'Kitale', lat: 1.0567, lng: 34.9507, constituencies: ['Kwanza', 'Endebess', 'Saboti', 'Kiminini', 'Cherangany'], baselineCsoCount: 8, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '027', county: 'Uasin Gishu', region: 'Rift Valley', capital: 'Eldoret', lat: 0.5143, lng: 35.2698, constituencies: ['Soy', 'Turbo', 'Moiben', 'Ainabkoi', 'Kapseret', 'Kesses'], baselineCsoCount: 13, baselinePeaceInitiatives: 5, baselineResolvedDeescalations: 4 },
  { code: '028', county: 'Elgeyo-Marakwet', region: 'Rift Valley', capital: 'Iten', lat: 0.8023, lng: 35.5649, constituencies: ['Marakwet East', 'Marakwet West', 'Keiyo North', 'Keiyo South'], baselineCsoCount: 7, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 3 },
  { code: '029', county: 'Nandi', region: 'Rift Valley', capital: 'Kapsabet', lat: 0.1836, lng: 35.1269, constituencies: ['Tinderet', 'Aldai', 'Nandi Hills', 'Chesumei', 'Emgwen', 'Mosop'], baselineCsoCount: 6, baselinePeaceInitiatives: 2, baselineResolvedDeescalations: 2 },
  { code: '030', county: 'Baringo', region: 'Rift Valley', capital: 'Kabarnet', lat: 0.4667, lng: 35.9667, constituencies: ['Tiaty', 'Baringo North', 'Baringo Central', 'Baringo South', 'Mogotio', 'Eldama Ravine'], baselineCsoCount: 10, baselinePeaceInitiatives: 4, baselineResolvedDeescalations: 4 },
  { code: '031', county: 'Laikipia', region: 'Rift Valley', capital: 'Rumuruti', lat: 0.2667, lng: 36.7833, constituencies: ['Laikipia West', 'Laikipia East', 'Laikipia North'], baselineCsoCount: 9, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 3 },
  { code: '032', county: 'Nakuru', region: 'Rift Valley', capital: 'Nakuru', lat: -0.3031, lng: 36.08, constituencies: ['Molo', 'Njoro', 'Naivasha', 'Gilgil', 'Kuresoi South', 'Kuresoi North', 'Subukia', 'Rongai', 'Bahati', 'Nakuru Town West', 'Nakuru Town East'], baselineCsoCount: 16, baselinePeaceInitiatives: 6, baselineResolvedDeescalations: 5 },
  { code: '033', county: 'Narok', region: 'Rift Valley', capital: 'Narok', lat: -1.0783, lng: 35.8601, constituencies: ['Kilgoris', 'Emurua Dikirr', 'Narok North', 'Narok East', 'Narok South', 'Narok West'], baselineCsoCount: 8, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 3 },
  { code: '034', county: 'Kajiado', region: 'Rift Valley', capital: 'Kajiado', lat: -2.0981, lng: 36.782, constituencies: ['Kajiado North', 'Kajiado Central', 'Kajiado East', 'Kajiado West', 'Kajiado South'], baselineCsoCount: 8, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '035', county: 'Kericho', region: 'Rift Valley', capital: 'Kericho', lat: -0.3689, lng: 35.2863, constituencies: ['Kipkelion East', 'Kipkelion West', 'Ainamoi', 'Bureti', 'Belgut', 'Sigowet/Soin'], baselineCsoCount: 7, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '036', county: 'Bomet', region: 'Rift Valley', capital: 'Bomet', lat: -0.7813, lng: 35.3416, constituencies: ['Sotik', 'Chepalungu', 'Bomet East', 'Bomet Central', 'Konoin'], baselineCsoCount: 6, baselinePeaceInitiatives: 2, baselineResolvedDeescalations: 2 },
  { code: '037', county: 'Kakamega', region: 'Western', capital: 'Kakamega', lat: 0.2827, lng: 34.7519, constituencies: ['Lugari', 'Likuyani', 'Malava', 'Lurambi', 'Navakholo', 'Mumias West', 'Mumias East', 'Matungu', 'Butere', 'Khwisero', 'Shinyalu', 'Ikolomani'], baselineCsoCount: 10, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '038', county: 'Vihiga', region: 'Western', capital: 'Mbale', lat: 0.083, lng: 34.722, constituencies: ['Vihiga', 'Sabatia', 'Hamisi', 'Luanda', 'Emuhaya'], baselineCsoCount: 5, baselinePeaceInitiatives: 2, baselineResolvedDeescalations: 1 },
  { code: '039', county: 'Bungoma', region: 'Western', capital: 'Bungoma', lat: 0.5635, lng: 34.5606, constituencies: ['Mt. Elgon', 'Sirisia', 'Kabuchai', 'Bumula', 'Kanduyi', 'Webuye East', 'Webuye West', 'Kimilili', 'Tongaren'], baselineCsoCount: 9, baselinePeaceInitiatives: 4, baselineResolvedDeescalations: 3 },
  { code: '040', county: 'Busia', region: 'Western', capital: 'Busia', lat: 0.4608, lng: 34.1115, constituencies: ['Teso North', 'Teso South', 'Nambale', 'Matayos', 'Butula', 'Funyula', 'Budalangi'], baselineCsoCount: 7, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '041', county: 'Siaya', region: 'Nyanza', capital: 'Siaya', lat: -0.0617, lng: 34.2881, constituencies: ['Ugenya', 'Ugunja', 'Alego Usonga', 'Gem', 'Bondo', 'Rarieda'], baselineCsoCount: 7, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '042', county: 'Kisumu', region: 'Nyanza', capital: 'Kisumu', lat: -0.0917, lng: 34.768, constituencies: ['Kisumu East', 'Kisumu West', 'Kisumu Central', 'Seme', 'Nyando', 'Muhoroni', 'Nyakach'], baselineCsoCount: 15, baselinePeaceInitiatives: 5, baselineResolvedDeescalations: 4 },
  { code: '043', county: 'Homa Bay', region: 'Nyanza', capital: 'Homa Bay', lat: -0.5273, lng: 34.4571, constituencies: ['Kasipul', 'Kabondo Kasipul', 'Karachuonyo', 'Rangwe', 'Homa Bay Town', 'Ndhiwa', 'Suba North', 'Suba South'], baselineCsoCount: 7, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '044', county: 'Migori', region: 'Nyanza', capital: 'Migori', lat: -1.0634, lng: 34.4731, constituencies: ['Rongo', 'Awendo', 'Suna East', 'Suna West', 'Uriri', 'Nyatike', 'Kuria West', 'Kuria East'], baselineCsoCount: 8, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 3 },
  { code: '045', county: 'Kisii', region: 'Nyanza', capital: 'Kisii', lat: -0.6817, lng: 34.7667, constituencies: ['Bonchari', 'South Mugirango', 'Bomachoge Borabu', 'Bobasi', 'Bomachoge Chache', 'Nyaribari Masaba', 'Nyaribari Chache', 'Kitutu Chache North', 'Kitutu Chache South'], baselineCsoCount: 8, baselinePeaceInitiatives: 3, baselineResolvedDeescalations: 2 },
  { code: '046', county: 'Nyamira', region: 'Nyanza', capital: 'Nyamira', lat: -0.5633, lng: 34.9358, constituencies: ['Kitutu Masaba', 'West Mugirango', 'North Mugirango', 'Borabu'], baselineCsoCount: 6, baselinePeaceInitiatives: 2, baselineResolvedDeescalations: 2 },
  { code: '047', county: 'Nairobi', region: 'Nairobi', capital: 'Nairobi', lat: -1.2921, lng: 36.8219, constituencies: ['Westlands', 'Dagoretti North', 'Dagoretti South', 'Lang’ata', 'Kibra', 'Roysambu', 'Kasarani', 'Ruaraka', 'Embakasi South', 'Embakasi North', 'Embakasi Central', 'Embakasi East', 'Embakasi West', 'Makadara', 'Kamukunji', 'Starehe', 'Mathare'], baselineCsoCount: 24, baselinePeaceInitiatives: 7, baselineResolvedDeescalations: 6 },
];

const COUNTY_BY_NAME = new Map<string, KenyaCounty47>(
  ALL_47_KENYA_COUNTIES.map((c) => [c.county.toLowerCase(), c])
);

export function findKenyaCounty47(name: string): KenyaCounty47 | undefined {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return undefined;
  const exact = COUNTY_BY_NAME.get(normalized);
  if (exact) return exact;
  return ALL_47_KENYA_COUNTIES.find(
    (c) =>
      c.county.toLowerCase().replace(/[^a-z]/g, '') === normalized.replace(/[^a-z]/g, '')
  );
}
