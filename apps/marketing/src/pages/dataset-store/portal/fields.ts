import type { PortalSide } from './session';

export type FieldType = 'text' | 'select' | 'multi' | 'yesno';

export type PortalField = {
  id: string;
  type: FieldType;
  label: string;
  placeholder?: string;
  options?: string[];
  required?: boolean;
  why: string;
};

export const FIELDS: Record<PortalSide, PortalField[]> = {
  demand: [
    {
      id: 'orgName',
      type: 'text',
      label: 'What is the organisation name?',
      placeholder: 'Lab, company or university name',
      required: true,
      why: 'Demand accounts are organisation-first. This names the buyer record the Exchange licences against.',
    },
    {
      id: 'orgType',
      type: 'select',
      label: 'What kind of buyer are you?',
      options: [
        'AI company',
        'Robotics developer',
        'Research laboratory',
        'University',
        'Technology company',
        'Other',
      ],
      required: true,
      why: 'Catalogue, quotes and licence templates follow the buyer type — not a public price list.',
    },
    {
      id: 'need',
      type: 'select',
      label: 'What do you need first?',
      options: [
        'Explore existing datasets',
        'Request access to a pack',
        'Brief a custom collection',
        'Understand licensing',
      ],
      required: true,
      why: 'The Demand room opens on the job you actually came to do.',
    },
    {
      id: 'useCase',
      type: 'text',
      label: 'What will the data be used for?',
      placeholder: 'e.g. train a manipulation policy on first-person hand+tool video',
      required: true,
      why: 'Use-case sits on the enquiry. Production access is not a public inbox.',
    },
    {
      id: 'privacy',
      type: 'yesno',
      label: 'Do you accept that capture must follow consent, privacy and the task protocol?',
      options: ['yes', 'no'],
      required: true,
      why: 'Licences travel with consent and blur. A buyer who cannot accept that does not enter Demand.',
    },
  ],
  supply: [
    {
      id: 'craft',
      type: 'select',
      label: 'What real-world work can you record?',
      options: [
        'Tailor / craft',
        'Mechanic',
        'Cook',
        'Cleaner',
        'Construction',
        'Other hands-on work',
      ],
      required: true,
      why: 'Supply onboarding is Exchange capture — not MyFace Profile showcase. Craft routes you to the right task briefs.',
    },
    {
      id: 'kit',
      type: 'select',
      label: 'What will you record with?',
      options: ['Smartphone + chest mount', 'Action camera', 'Wearable camera', 'Not sure yet'],
      required: true,
      why: 'MICA only accepts devices and mounts permitted for the assigned task.',
    },
    {
      id: 'tasks',
      type: 'select',
      label: 'How do you want to start?',
      options: [
        'Discover available capture tasks',
        'Follow a MICA guided brief',
        'Upload a sample sequence',
      ],
      required: true,
      why: 'The Supply room opens on the next capture job — not a guaranteed payout.',
    },
    {
      id: 'consentLicence',
      type: 'yesno',
      label: 'Will you agree separately to commercial licensing if a task is accepted?',
      options: ['yes', 'no'],
      required: true,
      why: 'Showcase and protocol are two doors. Licence and eligible earnings only apply when you consent to the task.',
    },
    {
      id: 'privacyPeople',
      type: 'yesno',
      label: 'Will you keep unrelated people and private spaces out of frame?',
      options: ['yes', 'no'],
      required: true,
      why: 'Quality and privacy gates fail footage that films bystanders. Safety and permission come first.',
    },
  ],
  control: [
    {
      id: 'teamName',
      type: 'text',
      label: 'Your name on the control desk',
      placeholder: 'Operations / commercial / governance',
      required: true,
      why: 'Platform control is an internal desk. Every action is attributed.',
    },
    {
      id: 'desk',
      type: 'select',
      label: 'Which desk are you on?',
      options: [
        'Operations',
        'Commercial',
        'Data governance',
        'Quality review',
        'Payments',
      ],
      required: true,
      why: 'The 12 OS layers around UPRM open on the desk you run — not a public signup.',
    },
    {
      id: 'invite',
      type: 'text',
      label: 'Invitation code',
      placeholder: 'Internal access code',
      required: true,
      why: 'Control is invitation-only in production. Demo may continue with a local code.',
    },
  ],
};

export function eligibleFields(side: PortalSide, answers: Record<string, unknown>) {
  return FIELDS[side].filter((f) => answers[f.id] === undefined || answers[f.id] === '');
}
