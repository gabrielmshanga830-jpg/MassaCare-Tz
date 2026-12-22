import { HERO_SPA_IMAGE, HOT_STONE_IMAGE } from '../data/therapists';
import {
  ProviderPhoto,
  ProviderProfile,
  Specialty,
  Therapist,
  TherapistService,
} from '../types/massacare';

const VALID_SPECIALTIES: Specialty[] = [
  'Swedish',
  'Deep Tissue',
  'Hot Stone',
  'Aromatherapy',
  'Sports',
];

export interface EditableServiceRow {
  name: string;
  specialty: Specialty;
  durationMin: number;
  priceTsh: number;
}

export function parseExtraServicesNote(note: string): EditableServiceRow[] {
  if (!note.trim()) return [];
  const rows: EditableServiceRow[] = [];
  for (const line of note.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split('|').map((p) => p.trim());
    if (parts.length < 4) continue;
    const [name, specRaw, durRaw, priceRaw] = parts;
    const specialty = VALID_SPECIALTIES.includes(specRaw as Specialty)
      ? (specRaw as Specialty)
      : 'Swedish';
    const durationMin = Math.max(15, Math.min(300, Number(durRaw) || 60));
    const priceTsh = Math.max(1000, Math.min(5000000, Number(priceRaw) || 50000));
    if (name.length >= 2) {
      rows.push({ name: name.slice(0, 60), specialty, durationMin, priceTsh });
    }
  }
  return rows.slice(0, 4);
}

export function serializeExtraServicesNote(rows: EditableServiceRow[]): string {
  return rows
    .filter((r) => r.name.trim().length >= 2)
    .slice(0, 4)
    .map(
      (r) =>
        `${r.name.replace(/\|/g, '/').trim().slice(0, 50)} | ${r.specialty} | ${Math.max(
          15,
          Math.min(300, Math.round(r.durationMin || 60))
        )} | ${Math.max(1000, Math.min(5000000, Math.round(r.priceTsh || 50000)))}`
    )
    .join('\n')
    .slice(0, 590);
}

export function providerProfileToTherapist(
  profile: ProviderProfile,
  photos?: ProviderPhoto[]
): Therapist {
  const safeSpecialties: Specialty[] =
    profile.specialties.length > 0 ? profile.specialties : ['Swedish'];

  const services: TherapistService[] = [
    {
      id: `${profile.userId}-main`,
      name: profile.primaryServiceName || 'Swedish Relaxation Massage',
      specialty: safeSpecialties[0],
      durationMin: Math.max(15, Math.min(300, profile.durationMin || 60)),
      priceTsh: Math.max(1000, profile.priceFromTsh || 60000),
      description: profile.bio.slice(0, 140),
    },
  ];

  const extra = parseExtraServicesNote(profile.extraServicesNote);
  extra.forEach((row, idx) => {
    services.push({
      id: `${profile.userId}-svc-${idx + 1}`,
      name: row.name,
      specialty: row.specialty,
      durationMin: row.durationMin,
      priceTsh: row.priceTsh,
      description: `Huduma ya kitaalamu ya ${row.specialty} (${row.durationMin} dk).`,
    });
  });

  const sortedPhotos = photos
    ? [...photos].sort((a, b) => (a.isCover === b.isCover ? a.order - b.order : a.isCover ? -1 : 1))
    : [];

  const mainPhoto =
    profile.coverPhoto ||
    sortedPhotos[0]?.dataUrl ||
    HERO_SPA_IMAGE;

  const gallery =
    sortedPhotos.length > 0
      ? sortedPhotos.map((p) => ({
          url: p.dataUrl,
          alt: p.caption || `${profile.name} — MassaCare Tz`,
        }))
      : [
          { url: mainPhoto, alt: `${profile.name} — MassaCare Tz` },
          { url: HOT_STONE_IMAGE, alt: 'Huduma ya masaji ya kitaalamu' },
        ];

  return {
    id: profile.userId,
    name: profile.name,
    title: profile.title || 'Mtaalamu wa Tiba ya Mwili',
    city: profile.city || 'Dar es Salaam',
    area: profile.area || profile.city || 'Mjini',
    rating: 5.0,
    reviewCount: 0,
    experienceYears: profile.experienceYears || 1,
    verified: profile.verified && profile.status === 'approved',
    featured: false,
    homeService: profile.homeService,
    studioAvailable: profile.studioAvailable,
    responseTime: 'Dk 15',
    languages: profile.languages
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    specialties: safeSpecialties,
    bio: profile.bio,
    photo: mainPhoto,
    gallery,
    services,
    availableSlots: ['09:00', '11:00', '14:00', '16:30', '18:30'],
    studioAddress:
      profile.studioAddress ||
      (profile.studioAvailable
        ? `${profile.area}, ${profile.city}`
        : 'Hotel / Lodge mliyokubaliana baada ya kuchat'),
  };
}
