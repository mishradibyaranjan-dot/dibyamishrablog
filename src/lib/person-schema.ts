// One identity for Dibya Ranjan Mishra across all structured data. Every page that
// mentions him as author, founder or subject points at PERSON_ID instead of repeating
// (and drifting from) the facts in src/lib/profile.ts.
import { certifications, education, languages, onsiteCountries, profileSummary, timeline } from "@/lib/profile";

const ORIGIN = "https://www.dibyamishra.co.in";
export const PERSON_ID = `${ORIGIN}/#person`;
export const PERSON_IMAGE =
  "https://storage.googleapis.com/gpt-engineer-file-uploads/pI8mCXobICTShgzD4uthW89NKmv1/social-images/social-1781504443585-picofme_(4).webp";
export const PERSON_SAME_AS = [
  "https://www.linkedin.com/in/dibya-mishra-55b94654",
  "https://github.com/mishradibyaranjan-dot/",
  "https://bold.pro/my/dibya-mishra-260203120923",
];
export const personRef = { "@id": PERSON_ID } as const;

const current = timeline[0]?.role.split(" — ") ?? [];
const currentTitle = current[0] ?? "Vice President & Country Head";
const currentEmployer = current[1] ?? "Crystal Tech Ventures";
const namedCredentials = certifications.filter((c) => /^(PMP|CSM|SAFe)\b/.test(c.name));

export function personNode() {
  return {
    "@type": "Person",
    "@id": PERSON_ID,
    name: "Dibya Ranjan Mishra",
    givenName: "Dibya Ranjan",
    familyName: "Mishra",
    alternateName: "Dibya Mishra",
    url: `${ORIGIN}/about`,
    image: PERSON_IMAGE,
    description: profileSummary,
    jobTitle: currentTitle,
    worksFor: { "@type": "Organization", name: currentEmployer },
    address: { "@type": "PostalAddress", addressLocality: "Hyderabad", addressRegion: "Telangana", addressCountry: "IN" },
    alumniOf: { "@type": "CollegeOrUniversity", name: "Utkal University" },
    hasCredential: [
      ...education.map((e) => ({ "@type": "EducationalOccupationalCredential", credentialCategory: "degree", name: e.degree })),
      ...namedCredentials.map((c) => ({ "@type": "EducationalOccupationalCredential", credentialCategory: "certification", name: c.name })),
    ],
    knowsLanguage: languages.map((l) => l.name),
    knowsAbout: [
      "Engineering leadership", "Global technology delivery", "Global Capability Centre setup", "Enterprise AI and automation",
      "Agentic AI", "Product engineering", "Technical program management", "Cloud transformation", "Digital transformation",
      "SaaS architecture", "Agile and SAFe delivery", "Application support leadership",
    ],
    ...(onsiteCountries.length ? { workLocation: onsiteCountries.map((name) => ({ "@type": "Country", name })) } : {}),
    sameAs: PERSON_SAME_AS,
  };
}
