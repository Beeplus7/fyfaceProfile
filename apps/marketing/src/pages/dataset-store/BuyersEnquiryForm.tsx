import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  prepareDatasetEnquiry,
  type DatasetEnquiryPayload,
  type PreparedEnquiry,
} from '../../lib/datasetEnquiry';

const ORG_TYPES = [
  'AI / Robotics Company',
  'University / Research Laboratory',
  'Technology Company',
  'Automotive / Manufacturing',
  'Data Collection Partner',
  'Other Organisation',
];

const USE_CASES = [
  'Robotics / Physical AI training',
  'Computer vision / perception',
  'Action recognition',
  'Human activity understanding',
  'AI model evaluation',
  'Academic research',
  'Other',
];

const ACTIVITIES = [
  'Household activities',
  'Mechanical / Automotive tasks',
  'Construction / Carpentry',
  'Cooking / Food preparation',
  'Cleaning / Maintenance',
  'Industrial / Manufacturing',
  'Healthcare / Care activities',
  'Agriculture',
  'Other / Custom activities',
];

const VOLUMES = [
  'Under 50 hours',
  '50–100 hours',
  '100–500 hours',
  '500–1,000 hours',
  '1,000–5,000 hours',
  '5,000+ hours',
  'Not yet determined',
];

const FORMATS = [
  'First-person video (POV)',
  'Task-level timestamps',
  'JSON activity metadata',
  'Action labels / annotations',
  'Synchronised sensor data',
  'Audio',
  'Not yet determined',
];

const ANNOTATIONS = [
  'Raw video only',
  'Video + structured metadata',
  'Video + action labels',
  'Fully annotated dataset',
  'Require technical consultation',
];

const METHODS = [
  'Existing datasets',
  'Custom remote capture',
  'Supervised on-site capture',
  'Combination of existing and custom data',
  'Open to recommendation',
];

const LICENCES = [
  'Non-exclusive commercial licence',
  'Exclusive dataset licence (subject to negotiation)',
  'Research / academic licence',
  'Evaluation / pilot licence',
  'Require licensing consultation',
];

const TIMELINES = [
  'Immediately / urgent',
  'Within 1–3 months',
  'Within 3–6 months',
  '6+ months',
  'Exploratory',
];

const BUDGETS = [
  'Under $5,000',
  '$5,000–$25,000',
  '$25,000–$100,000',
  '$100,000+',
  'Prefer to discuss',
];

const empty = (dataset = ''): DatasetEnquiryPayload => ({
  organisationType: '',
  organisationName: '',
  website: '',
  country: '',
  contactName: '',
  businessEmail: '',
  primaryUseCase: '',
  activityCategories: ['Mechanical / Automotive tasks'],
  volume: '',
  dataFormats: ['First-person video (POV)'],
  annotation: '',
  projectNotes: dataset ? `Dataset of interest: ${dataset}.` : '',
  collectionMethod: '',
  locations: '',
  licensing: '',
  timeline: '',
  budget: '',
  datasetOfInterest: dataset,
  contactConsent: false,
  marketingConsent: false,
});

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-mono2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">
        {label}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  'w-full rounded-xl border border-white/12 bg-white/5 px-3 py-2.5 text-[14px] text-white outline-none placeholder:text-white/30 focus:border-[#FFE500]';

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export default function BuyersEnquiryForm() {
  const [params] = useSearchParams();
  const seed = params.get('dataset') || '';
  const [form, setForm] = useState<DatasetEnquiryPayload>(() => empty(seed));

  useEffect(() => {
    if (!seed) return;
    setForm((f) => ({
      ...f,
      datasetOfInterest: seed,
      projectNotes: f.projectNotes.includes(seed) ? f.projectNotes : `Dataset of interest: ${seed}.`,
    }));
  }, [seed]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [prepared, setPrepared] = useState<PreparedEnquiry | null>(null);

  const set = <K extends keyof DatasetEnquiryPayload>(key: K, value: DatasetEnquiryPayload[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const missing = useMemo(() => {
    const m: string[] = [];
    if (!form.organisationType) m.push('organisation type');
    if (!form.organisationName.trim()) m.push('organisation name');
    if (!form.country.trim()) m.push('country');
    if (!form.contactName.trim()) m.push('contact name');
    if (!form.businessEmail.trim() || !form.businessEmail.includes('@')) m.push('business email');
    if (!form.primaryUseCase) m.push('primary use case');
    if (!form.activityCategories.length) m.push('activity categories');
    if (!form.volume) m.push('estimated volume');
    if (!form.dataFormats.length) m.push('data formats');
    if (!form.annotation) m.push('annotation requirements');
    if (!form.collectionMethod) m.push('collection method');
    if (!form.licensing) m.push('licensing arrangement');
    if (!form.timeline) m.push('delivery timeline');
    if (!form.contactConsent) m.push('contact consent');
    return m;
  }, [form]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (missing.length) {
      setError(`Please complete: ${missing.join(', ')}.`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const row = await prepareDatasetEnquiry(form);
      setPrepared(row);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not prepare this enquiry.');
    }
    setBusy(false);
  };

  if (prepared) {
    return (
      <div className="rounded-[28px] border border-[#FFE500]/30 bg-[#111] p-6 sm:p-8">
        <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#FFE500]">
          Enquiry prepared · {prepared.status.replace('_', ' ')}
        </p>
        <h3 className="font-display mt-2 text-[28px] font-black tracking-[-0.04em]">
          {prepared.code}
        </h3>
        <p className="mt-2 text-[14px] text-white/60">
          Stage 1 of 9 — Enquiry received. Our data partnerships team will qualify this request. No
          purchase commitment has been created.
        </p>
        <dl className="mt-5 grid gap-3 text-[13px] sm:grid-cols-2">
          {[
            ['Organisation', prepared.payload.organisationName],
            ['Type', prepared.payload.organisationType],
            ['Contact', `${prepared.payload.contactName} · ${prepared.payload.businessEmail}`],
            ['Use case', prepared.payload.primaryUseCase],
            ['Volume', prepared.payload.volume],
            ['Licence', prepared.payload.licensing],
            ['Activities', prepared.payload.activityCategories.join(', ')],
            ['Source', prepared.source === 'supabase' ? 'Secure enquiry ledger' : 'Local review copy'],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-white/5 px-4 py-3">
              <dt className="font-mono2 text-[10px] uppercase tracking-[0.14em] text-white/40">{k}</dt>
              <dd className="mt-1 text-white">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 text-[12px] leading-relaxed text-white/45">
          Prototype: this prepares the enquiry for internal review. Production submissions go to a
          secure MyFace business-enquiry system — not a public inbox or spreadsheet.
        </p>
        <button
          type="button"
          onClick={() => {
            setPrepared(null);
            setForm(empty());
          }}
          className="mt-5 rounded-full border border-white/15 px-4 py-2.5 text-[13px] font-bold"
        >
          Prepare another enquiry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <fieldset className="rounded-[28px] border border-white/10 bg-[#111] p-5 sm:p-7">
        <legend className="px-2 font-mono2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#FFE500]">
          A · Organisation details
        </legend>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Organisation type">
            <select className={inputClass} value={form.organisationType} onChange={(e) => set('organisationType', e.target.value)}>
              <option value="">Select type</option>
              {ORG_TYPES.map((o) => (
                <option key={o} value={o} className="text-black">
                  {o}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Organisation name">
            <input className={inputClass} value={form.organisationName} onChange={(e) => set('organisationName', e.target.value)} />
          </Field>
          <Field label="Website">
            <input className={inputClass} value={form.website} onChange={(e) => set('website', e.target.value)} placeholder="https://" />
          </Field>
          <Field label="Country of operation">
            <input className={inputClass} value={form.country} onChange={(e) => set('country', e.target.value)} />
          </Field>
          <Field label="Contact person's name">
            <input className={inputClass} value={form.contactName} onChange={(e) => set('contactName', e.target.value)} />
          </Field>
          <Field label="Business email">
            <input type="email" className={inputClass} value={form.businessEmail} onChange={(e) => set('businessEmail', e.target.value)} />
          </Field>
        </div>
      </fieldset>

      <fieldset className="rounded-[28px] border border-white/10 bg-[#111] p-5 sm:p-7">
        <legend className="px-2 font-mono2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8FFF4A]">
          B · Dataset requirements
        </legend>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Primary use case">
            <select className={inputClass} value={form.primaryUseCase} onChange={(e) => set('primaryUseCase', e.target.value)}>
              <option value="">Select use case</option>
              {USE_CASES.map((o) => (
                <option key={o} value={o} className="text-black">
                  {o}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Estimated video volume">
            <select className={inputClass} value={form.volume} onChange={(e) => set('volume', e.target.value)}>
              <option value="">Select volume</option>
              {VOLUMES.map((o) => (
                <option key={o} value={o} className="text-black">
                  {o}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <p className="mt-5 font-mono2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">
          Activity categories required · select all that apply
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {ACTIVITIES.map((a) => (
            <label key={a} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[13px]">
              <input
                type="checkbox"
                checked={form.activityCategories.includes(a)}
                onChange={() => set('activityCategories', toggle(form.activityCategories, a))}
              />
              {a}
            </label>
          ))}
        </div>
        <p className="mt-5 font-mono2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">
          Required data formats
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {FORMATS.map((a) => (
            <label key={a} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[13px]">
              <input
                type="checkbox"
                checked={form.dataFormats.includes(a)}
                onChange={() => set('dataFormats', toggle(form.dataFormats, a))}
              />
              {a}
            </label>
          ))}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Annotation requirements">
            <select className={inputClass} value={form.annotation} onChange={(e) => set('annotation', e.target.value)}>
              <option value="">Select annotation</option>
              {ANNOTATIONS.map((o) => (
                <option key={o} value={o} className="text-black">
                  {o}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Dataset of interest (optional)">
            <input className={inputClass} value={form.datasetOfInterest} onChange={(e) => set('datasetOfInterest', e.target.value)} />
          </Field>
        </div>
        <Field label="Describe your project and specific requirements">
          <textarea
            rows={4}
            className={`${inputClass} mt-1.5 resize-y`}
            value={form.projectNotes}
            onChange={(e) => set('projectNotes', e.target.value)}
          />
        </Field>
      </fieldset>

      <fieldset className="rounded-[28px] border border-white/10 bg-[#111] p-5 sm:p-7">
        <legend className="px-2 font-mono2 text-[11px] font-bold uppercase tracking-[0.16em] text-white/70">
          C · Collection and licensing preferences
        </legend>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Collection method">
            <select className={inputClass} value={form.collectionMethod} onChange={(e) => set('collectionMethod', e.target.value)}>
              <option value="">Select method</option>
              {METHODS.map((o) => (
                <option key={o} value={o} className="text-black">
                  {o}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Preferred collection location(s)">
            <input className={inputClass} value={form.locations} onChange={(e) => set('locations', e.target.value)} placeholder="UK, Nigeria, Kenya…" />
          </Field>
          <Field label="Preferred licensing arrangement">
            <select className={inputClass} value={form.licensing} onChange={(e) => set('licensing', e.target.value)}>
              <option value="">Select licence</option>
              {LICENCES.map((o) => (
                <option key={o} value={o} className="text-black">
                  {o}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Expected delivery timeline">
            <select className={inputClass} value={form.timeline} onChange={(e) => set('timeline', e.target.value)}>
              <option value="">Select timeline</option>
              {TIMELINES.map((o) => (
                <option key={o} value={o} className="text-black">
                  {o}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Indicative budget (optional)">
            <select className={inputClass} value={form.budget} onChange={(e) => set('budget', e.target.value)}>
              <option value="">Prefer not to say</option>
              {BUDGETS.map((o) => (
                <option key={o} value={o} className="text-black">
                  {o}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </fieldset>

      <fieldset className="rounded-[28px] border border-white/10 bg-[#111] p-5 sm:p-7">
        <legend className="px-2 font-mono2 text-[11px] font-bold uppercase tracking-[0.16em] text-white/70">
          D · Additional information
        </legend>
        <label className="mt-4 flex items-start gap-3 text-[13px] leading-relaxed">
          <input
            type="checkbox"
            className="mt-1"
            checked={form.contactConsent}
            onChange={(e) => set('contactConsent', e.target.checked)}
          />
          <span>
            I agree to be contacted about this business enquiry and acknowledge the{' '}
            <Link to="/legal/privacy" className="underline decoration-[#FFE500] underline-offset-2">
              MyFace privacy notice
            </Link>
            .
          </span>
        </label>
        <label className="mt-3 flex items-start gap-3 text-[13px] leading-relaxed text-white/70">
          <input
            type="checkbox"
            className="mt-1"
            checked={form.marketingConsent}
            onChange={(e) => set('marketingConsent', e.target.checked)}
          />
          <span>Optional: send me updates about new Physical AI datasets and capture programmes.</span>
        </label>
        <p className="mt-4 text-[12px] text-white/45">
          No purchase commitment is created by submitting this enquiry. Production submissions go to a
          secure MyFace business-enquiry system — not a public inbox.
        </p>
        {error ? <p className="mt-3 text-[13px] font-semibold text-[#FF8A00]">{error}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="mt-5 w-full rounded-full bg-[#FFE500] py-3.5 text-[14px] font-extrabold text-black disabled:opacity-50 sm:w-auto sm:px-8"
        >
          {busy ? 'Preparing…' : 'Prepare enquiry for review'}
        </button>
      </fieldset>
    </form>
  );
}
