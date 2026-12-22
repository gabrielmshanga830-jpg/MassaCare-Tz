import { Therapist } from '../types/massacare';

export const HERO_SPA_IMAGE = '/src/assets/images/massacare_hero_spa_1797866376271.jpg';
export const HOT_STONE_IMAGE = '/src/assets/images/service_hot_stone_1797866377811.jpg';

export const CITIES = ['Dar es Salaam', 'Arusha', 'Mwanza', 'Dodoma', 'Zanzibar'] as const;

export const FILTER_OPTIONS = [
  'Wote',
  'Dar es Salaam',
  'Arusha',
  'Mwanza',
  'Dodoma',
  'Zanzibar',
  'Swedish',
  'Deep Tissue',
  'Hot Stone',
  'Aromatherapy',
  'Sports',
  'Nyumbani',
] as const;

export type FilterOption = (typeof FILTER_OPTIONS)[number];

export const THERAPISTS: Therapist[] = [
  {
    id: 'amira-hassan',
    name: 'Amira Hassan',
    title: 'Mtaalamu wa Tiba ya Mwili & Aromatherapy',
    city: 'Dar es Salaam',
    area: 'Masaki',
    rating: 4.9,
    reviewCount: 68,
    experienceYears: 7,
    verified: true,
    featured: true,
    homeService: true,
    studioAvailable: true,
    responseTime: 'Dk 10',
    languages: ['Kiswahili', 'Kiingereza'],
    specialties: ['Swedish', 'Aromatherapy', 'Hot Stone'],
    bio: 'Mtaalamu aliyeidhinishwa na uzoefu wa miaka 7 katika tiba ya kupunguza msongo wa mawazo, maumivu ya mgongo na mabega. Huduma hutolewa kwa vifaa safi na mafuta asilia ya Tanzania.',
    photo: '/src/assets/images/therapist_amira_1797866375108.jpg',
    gallery: [
      { url: '/src/assets/images/therapist_amira_1797866375108.jpg', alt: 'Amira Hassan studio ya masaji Masaki' },
      { url: HERO_SPA_IMAGE, alt: 'Chumba cha tiba tulivu MassaCare Tz' },
      { url: HOT_STONE_IMAGE, alt: 'Mawe ya moto na mafuta asilia ya aromatherapy' },
    ],
    services: [
      {
        id: 'amira-swedish-60',
        name: 'Swedish Relaxation Massage',
        specialty: 'Swedish',
        durationMin: 60,
        priceTsh: 75000,
        description: 'Masaji laini ya mwili mzima kwa utulivu wa akili na mzunguko mzuri wa damu.',
      },
      {
        id: 'amira-aroma-90',
        name: 'Aromatherapy ya Mafuta Asilia',
        specialty: 'Aromatherapy',
        durationMin: 90,
        priceTsh: 115000,
        description: 'Mchanganyiko wa mafuta ya mkaratusi na lavender kupunguza uchovu na msongo.',
      },
      {
        id: 'amira-stone-90',
        name: 'Hot Stone Therapy',
        specialty: 'Hot Stone',
        durationMin: 90,
        priceTsh: 130000,
        description: 'Tiba ya mawe ya volkano yenye joto wastani kwa ajili ya misuli iliyokaza.',
      },
    ],
    availableSlots: ['09:00', '11:00', '14:00', '16:30', '18:30'],
    studioAddress: 'Haile Selassie Rd, Suite 14, Masaki, Dar es Salaam',
  },
  {
    id: 'david-mollel',
    name: 'David Mollel',
    title: 'Mtaalamu wa Deep Tissue & Sports Recovery',
    city: 'Arusha',
    area: 'Njiro / Oysterbay',
    rating: 4.8,
    reviewCount: 52,
    experienceYears: 9,
    verified: true,
    featured: true,
    homeService: true,
    studioAvailable: true,
    responseTime: 'Dk 15',
    languages: ['Kiswahili', 'Kiingereza'],
    specialties: ['Deep Tissue', 'Sports', 'Swedish'],
    bio: 'Nimejikita katika tiba ya misuli ya kina kwa wanamichezo, wasafiri wa safari na wanaofanya kazi ofisini kwa muda mrefu. Lengo ni kurejesha wepesi wa viungo bila maumivu.',
    photo: '/src/assets/images/therapist_david_1797866377101.jpg',
    gallery: [
      { url: '/src/assets/images/therapist_david_1797866377101.jpg', alt: 'David Mollel mtaalamu wa tiba ya misuli' },
      { url: HOT_STONE_IMAGE, alt: 'Vifaa vya tiba ya misuli na taulo safi' },
      { url: HERO_SPA_IMAGE, alt: 'Mazingira ya tiba ya MassaCare Tz' },
    ],
    services: [
      {
        id: 'david-deep-60',
        name: 'Deep Tissue Recovery',
        specialty: 'Deep Tissue',
        durationMin: 60,
        priceTsh: 85000,
        description: 'Mgandamizo wa kina kulegeza mafundo sugu ya mgongo, shingo na mabega.',
      },
      {
        id: 'david-sports-90',
        name: 'Sports Performance Massage',
        specialty: 'Sports',
        durationMin: 90,
        priceTsh: 125000,
        description: 'Tiba maalum kabla au baada ya mazoezi, mbio au kupanda mlima.',
      },
      {
        id: 'david-swedish-60',
        name: 'Swedish Back & Full Body',
        specialty: 'Swedish',
        durationMin: 60,
        priceTsh: 70000,
        description: 'Tiba ya wastani kwa ajili ya mapumziko ya haraka na kuondoa uchovu wa siku.',
      },
    ],
    availableSlots: ['08:30', '10:30', '13:30', '16:00', '18:00'],
    studioAddress: 'Old Moshi Rd, Wellness House 8, Arusha',
  },
  {
    id: 'neema-kilonzo',
    name: 'Neema Kilonzo',
    title: 'Mtaalamu wa Hot Stone & Holistic Wellness',
    city: 'Zanzibar',
    area: 'Stone Town',
    rating: 5.0,
    reviewCount: 44,
    experienceYears: 6,
    verified: true,
    featured: true,
    homeService: true,
    studioAvailable: true,
    responseTime: 'Dk 12',
    languages: ['Kiswahili', 'Kiingereza'],
    specialties: ['Hot Stone', 'Aromatherapy', 'Deep Tissue'],
    bio: 'Ninatoa huduma za utulivu zinazochanganya mbinu za kisasa za tiba ya mwili na viungo asilia vya Zanzibar kama karafuu na ylang-ylang kwa afya ya mwili na akili.',
    photo: '/src/assets/images/therapist_neema_1797866376850.jpg',
    gallery: [
      { url: '/src/assets/images/therapist_neema_1797866376850.jpg', alt: 'Neema Kilonzo mtaalamu wa spa Zanzibar' },
      { url: HOT_STONE_IMAGE, alt: 'Mawe ya joto ya basalt na mafuta ya karafuu' },
      { url: HERO_SPA_IMAGE, alt: 'Mazingira ya utulivu yenye taa laini' },
    ],
    services: [
      {
        id: 'neema-stone-60',
        name: 'Zanzibar Hot Stone Balance',
        specialty: 'Hot Stone',
        durationMin: 60,
        priceTsh: 95000,
        description: 'Mawe ya joto yaliyochaguliwa kwa umakini kwa ajili ya mgongo na miguu.',
      },
      {
        id: 'neema-aroma-90',
        name: 'Spice Island Aromatherapy',
        specialty: 'Aromatherapy',
        durationMin: 90,
        priceTsh: 135000,
        description: 'Mafuta ya asili ya Zanzibar yenye harufu tulivu kwa usingizi bora.',
      },
      {
        id: 'neema-deep-90',
        name: 'Deep Tissue & Neck Release',
        specialty: 'Deep Tissue',
        durationMin: 90,
        priceTsh: 145000,
        description: 'Tiba ya kina inayoondoa mkazo wa muda mrefu kwenye mabega na uti wa mgongo.',
      },
    ],
    availableSlots: ['09:30', '11:30', '14:30', '17:00', '19:00'],
    studioAddress: 'Kenyatta Rd, Sanctuary Court, Stone Town, Zanzibar',
  },
];

export function formatTsh(amount: number): string {
  return `TSh ${Math.round(amount).toLocaleString('en-US')}`;
}

export function getTherapistById(id: string): Therapist | undefined {
  return THERAPISTS.find((t) => t.id === id);
}
