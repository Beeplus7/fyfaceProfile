import { useState } from 'react';
import { Check, Save } from 'lucide-react';
import { saveProcessSnapshot, type ProcessSaveInput } from '../../../lib/uprm/processSaves';

type Props = {
  snapshot: ProcessSaveInput;
};

export default function SaveProgressButton({ snapshot }: Props) {
  const [ok, setOk] = useState(false);

  function onSave() {
    saveProcessSnapshot(snapshot);
    setOk(true);
    window.setTimeout(() => setOk(false), 1600);
  }

  return (
    <button
      type="button"
      onClick={onSave}
      className={`inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[12px] font-extrabold ${ok ? 'bg-[#8FFF4A] text-[#0b0b1e]' : 'border border-white/15'}`}
      aria-label="Save this process stage to UPRM"
    >
      {ok ? <Check size={14} /> : <Save size={14} />}
      {ok ? 'Saved' : 'Save'}
    </button>
  );
}
