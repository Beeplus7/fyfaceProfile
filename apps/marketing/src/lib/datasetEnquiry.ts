import { supabase, isSupabaseConfigured } from './supabase';

export type DatasetEnquiryPayload = {
  organisationType: string;
  organisationName: string;
  website: string;
  country: string;
  contactName: string;
  businessEmail: string;
  primaryUseCase: string;
  activityCategories: string[];
  volume: string;
  dataFormats: string[];
  annotation: string;
  projectNotes: string;
  collectionMethod: string;
  locations: string;
  licensing: string;
  timeline: string;
  budget: string;
  datasetOfInterest: string;
  contactConsent: boolean;
  marketingConsent: boolean;
};

export type PreparedEnquiry = {
  id: string;
  code: string;
  status: 'new_enquiry';
  source: 'supabase' | 'local';
  createdAt: string;
  payload: DatasetEnquiryPayload;
};

const KEY = 'mfp-dataset-enquiries-v1';

function enquiryCode() {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `MX-${stamp}-${rand}`;
}

function readLocal(): PreparedEnquiry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function prepareDatasetEnquiry(
  payload: DatasetEnquiryPayload,
): Promise<PreparedEnquiry> {
  const createdAt = new Date().toISOString();
  const code = enquiryCode();

  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('dataset_enquiries')
      .insert({
        enquiry_code: code,
        status: 'new_enquiry',
        organisation_name: payload.organisationName,
        contact_email: payload.businessEmail,
        payload,
      })
      .select('id, enquiry_code, created_at')
      .single();
    if (!error && data?.id) {
      return {
        id: data.id as string,
        code: (data.enquiry_code as string) || code,
        status: 'new_enquiry',
        source: 'supabase',
        createdAt: (data.created_at as string) || createdAt,
        payload,
      };
    }
  }

  const row: PreparedEnquiry = {
    id: `local-${Date.now()}`,
    code,
    status: 'new_enquiry',
    source: 'local',
    createdAt,
    payload,
  };
  localStorage.setItem(KEY, JSON.stringify([row, ...readLocal()].slice(0, 25)));
  return row;
}
