import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, UserPlus } from 'lucide-react';
import type { Gender } from '../../shared/familyTypes';
import { useFamily } from '../context/FamilyContext';
import { GenderGlyph } from '../components/MemberBadge';

export function AddMemberPage() {
  const navigate = useNavigate();
  const { members, createMember, mutating } = useFamily();

  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [birthDate, setBirthDate] = useState('');
  const [bio, setBio] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent, addAnother: boolean) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setValidationError('Full name is required.');
      return;
    }
    if (trimmed.length > 120) {
      setValidationError('Full name must be 120 characters or fewer.');
      return;
    }
    if (members.some((m) => m.name.trim().toLowerCase() === trimmed.toLowerCase())) {
      setValidationError(`A family member named "${trimmed}" already exists.`);
      return;
    }

    try {
      setValidationError(null);
      await createMember({
        name: trimmed,
        gender,
        birthDate: birthDate.trim(),
        bio: bio.trim(),
      });
      if (addAnother) {
        setName('');
        setBirthDate('');
        setBio('');
      } else {
        navigate('/members');
      }
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Unable to add member.');
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F5F5F5]">Add Family Member</h1>
          <p className="text-sm text-[#A3A3A3] mt-1">
            Register an individual in the knowledge base before defining parent relationships.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/members')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#151C17] hover:bg-[#1D2820] border border-[#263329] text-xs font-medium text-[#F5F5F5] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Directory
        </button>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e, false)}
        className="bg-[#151C17] border border-[#263329] rounded-xl p-6 space-y-5"
      >
        {validationError && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-[#DC2626]/15 border border-[#DC2626]/40 text-sm text-[#FCA5A5]"
          >
            {validationError}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="member-name" className="block text-sm font-medium text-[#F5F5F5]">
            Full Name <span className="text-[#FF8C00]">*</span>
          </label>
          <input
            id="member-name"
            type="text"
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Ravi, Priya, Arjun"
            className="w-full px-4 py-2.5 rounded-lg bg-[#0B0F0C] border border-[#263329] text-sm text-[#F5F5F5] placeholder:text-[#737373] focus:outline-none focus:border-[#FF8C00]"
          />
          <p className="text-xs text-[#A3A3A3]">
            Names must be unique within the family workspace to keep logical predicates unambiguous.
          </p>
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-medium text-[#F5F5F5]">
            Gender <span className="text-[#FF8C00]">*</span>
          </span>
          <div className="grid grid-cols-3 gap-3">
            {(['male', 'female', 'other'] as const).map((option) => {
              const active = gender === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setGender(option)}
                  aria-pressed={active}
                  className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
                    active
                      ? option === 'female'
                        ? 'bg-[#22C55E]/15 border-[#22C55E] text-[#22C55E]'
                        : 'bg-[#FF8C00]/15 border-[#FF8C00] text-[#FF8C00]'
                      : 'bg-[#0B0F0C] border-[#263329] text-[#A3A3A3] hover:text-[#F5F5F5]'
                  }`}
                >
                  <GenderGlyph gender={option} className="w-4 h-4" />
                  <span className="capitalize">{option}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="member-dob" className="block text-sm font-medium text-[#F5F5F5]">
            Date of Birth <span className="text-[#A3A3A3] font-normal">(optional)</span>
          </label>
          <input
            id="member-dob"
            type="date"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            className="w-full px-4 py-2.5 rounded-lg bg-[#0B0F0C] border border-[#263329] text-sm text-[#F5F5F5] focus:outline-none focus:border-[#FF8C00]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="member-bio" className="block text-sm font-medium text-[#F5F5F5]">
            Short Description <span className="text-[#A3A3A3] font-normal">(optional)</span>
          </label>
          <textarea
            id="member-bio"
            rows={3}
            maxLength={500}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Brief biographical context, profession, or family notes..."
            className="w-full px-4 py-2.5 rounded-lg bg-[#0B0F0C] border border-[#263329] text-sm text-[#F5F5F5] placeholder:text-[#737373] focus:outline-none focus:border-[#FF8C00]"
          />
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            disabled={mutating}
            onClick={(e) => void handleSubmit(e, true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1D2820] hover:bg-[#263329] text-[#F5F5F5] border border-[#2A372D] text-sm font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Check className="w-4 h-4 text-[#22C55E]" />
            Save &amp; Add Another
          </button>
          <button
            type="submit"
            disabled={mutating}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FF8C00] hover:bg-[#FF6B00] text-[#0B0F0C] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" />
            {mutating ? 'Saving...' : 'Save Member'}
          </button>
        </div>
      </form>
    </div>
  );
}
