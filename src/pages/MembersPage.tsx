import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, Search, Trash2, UserPlus, Users, X } from 'lucide-react';
import type { FamilyMember, Gender } from '../../shared/familyTypes';
import { useFamily } from '../context/FamilyContext';
import { formatGenderLabel, GenderGlyph, MemberAvatar } from '../components/MemberBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function MembersPage() {
  const navigate = useNavigate();
  const { members, facts, loading, mutating, updateMember, deleteMember } = useFamily();
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<'all' | Gender>('all');
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null);
  const [deletingMember, setDeletingMember] = useState<FamilyMember | null>(null);

  // Edit form state
  const [editName, setEditName] = useState('');
  const [editGender, setEditGender] = useState<Gender>('male');
  const [editBirthDate, setEditBirthDate] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const openEdit = (member: FamilyMember) => {
    setEditingMember(member);
    setEditName(member.name);
    setEditGender(member.gender);
    setEditBirthDate(member.birthDate ?? '');
    setEditBio(member.bio ?? '');
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    if (!editName.trim()) {
      setEditError('Full name is required.');
      return;
    }
    try {
      setEditError(null);
      await updateMember(editingMember.id, {
        name: editName.trim(),
        gender: editGender,
        birthDate: editBirthDate.trim(),
        bio: editBio.trim(),
      });
      setEditingMember(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to save changes.');
    }
  };

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (genderFilter !== 'all' && m.gender !== genderFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        (m.bio ?? '').toLowerCase().includes(q) ||
        (m.birthDate ?? '').includes(q)
      );
    });
  }, [members, searchQuery, genderFilter]);

  const countConnections = (memberId: string) =>
    facts.filter((f) => f.subjectId === memberId || f.objectId === memberId).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F5F5F5]">Family Members</h1>
          <p className="text-sm text-[#A3A3A3] mt-1">
            Manage individual member profiles stored in your family knowledge base.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/add-member')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FF8C00] hover:bg-[#FF6B00] text-[#0B0F0C] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          Add Member
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-[#151C17] border border-[#263329] rounded-xl p-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[#A3A3A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="member-search" className="sr-only">
            Search family members
          </label>
          <input
            id="member-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, bio, or birth date..."
            className="w-full pl-10 pr-4 py-2 rounded-lg bg-[#0B0F0C] border border-[#263329] text-sm text-[#F5F5F5] placeholder:text-[#737373] focus:outline-none focus:border-[#FF8C00]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0B0F0C] border border-[#263329] rounded-lg self-start md:self-auto">
          {(['all', 'male', 'female', 'other'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGenderFilter(g)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                genderFilter === g
                  ? 'bg-[#FF8C00] text-[#0B0F0C] font-semibold'
                  : 'text-[#A3A3A3] hover:text-[#F5F5F5]'
              }`}
            >
              {g === 'all' ? 'All' : formatGenderLabel(g)}
            </button>
          ))}
        </div>
      </div>

      {/* Member Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-44 rounded-xl bg-[#151C17] border border-[#263329] animate-pulse"
            />
          ))}
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="bg-[#151C17] border border-dashed border-[#2A372D] rounded-xl p-10 text-center space-y-3">
          <Users className="w-9 h-9 text-[#A3A3A3] mx-auto" />
          <h2 className="text-base font-semibold text-[#F5F5F5]">
            {members.length === 0 ? 'No family members yet' : 'No matching members found'}
          </h2>
          <p className="text-sm text-[#A3A3A3] max-w-md mx-auto">
            {members.length === 0
              ? 'Add your first family member to begin recording father_of and mother_of relationships.'
              : 'Try adjusting your search text or gender filter.'}
          </p>
          {members.length === 0 && (
            <button
              type="button"
              onClick={() => navigate('/add-member')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FF8C00] hover:bg-[#FF6B00] text-[#0B0F0C] font-semibold text-sm transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              Add First Member
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredMembers.map((member) => {
            const directFactsCount = countConnections(member.id);
            return (
              <article
                key={member.id}
                className="bg-[#151C17] border border-[#263329] rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#374A3C] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <MemberAvatar member={member} size="md" />
                      <div className="min-w-0">
                        <h2 className="font-display text-base font-semibold text-[#F5F5F5] truncate">
                          {member.name}
                        </h2>
                        <div className="flex items-center gap-1.5 text-xs text-[#A3A3A3] mt-0.5">
                          <GenderGlyph gender={member.gender} className="w-3.5 h-3.5 shrink-0" />
                          <span>{formatGenderLabel(member.gender)}</span>
                          {member.birthDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{member.birthDate}</span>
                            </>
                          )}
                          {member.isDemo && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#FF8C00]">Sample</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(member)}
                        aria-label={`Edit ${member.name}`}
                        className="p-2 rounded-lg text-[#A3A3A3] hover:text-[#F5F5F5] hover:bg-[#1D2820] transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingMember(member)}
                        aria-label={`Delete ${member.name}`}
                        className="p-2 rounded-lg text-[#A3A3A3] hover:text-[#EF4444] hover:bg-[#1D2820] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-[#A3A3A3] leading-relaxed line-clamp-2 min-h-[2.25rem]">
                    {member.bio ? member.bio : 'No biographical notes added yet.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#222D25] flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#A3A3A3] tabular-nums">
                    {directFactsCount} direct fact{directFactsCount === 1 ? '' : 's'}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(`/explorer?member=${encodeURIComponent(member.id)}`)}
                    className="font-medium text-[#22C55E] hover:text-[#4ADE80] transition-colors whitespace-nowrap"
                  >
                    Explore Relations
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Edit Member Modal */}
      {editingMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-member-title"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg bg-[#151C17] border border-[#2A372D] rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="edit-member-title" className="font-display text-lg font-semibold text-[#F5F5F5]">
                Edit {editingMember.name}
              </h2>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                aria-label="Close edit dialog"
                className="p-1.5 rounded-lg text-[#A3A3A3] hover:text-[#F5F5F5] hover:bg-[#1D2820]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div className="p-3 rounded-lg bg-[#DC2626]/15 border border-[#DC2626]/40 text-xs text-[#FCA5A5]">
                {editError}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="edit-name" className="block text-xs font-medium text-[#D4D4D4]">
                Full Name
              </label>
              <input
                id="edit-name"
                type="text"
                required
                maxLength={120}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B0F0C] border border-[#263329] text-sm text-[#F5F5F5] focus:outline-none focus:border-[#FF8C00]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="edit-gender" className="block text-xs font-medium text-[#D4D4D4]">
                  Gender
                </label>
                <select
                  id="edit-gender"
                  value={editGender}
                  onChange={(e) => setEditGender(e.target.value as Gender)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#0B0F0C] border border-[#263329] text-sm text-[#F5F5F5] focus:outline-none focus:border-[#FF8C00]"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="edit-birth" className="block text-xs font-medium text-[#D4D4D4]">
                  Date of Birth (Optional)
                </label>
                <input
                  id="edit-birth"
                  type="date"
                  value={editBirthDate}
                  onChange={(e) => setEditBirthDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#0B0F0C] border border-[#263329] text-sm text-[#F5F5F5] focus:outline-none focus:border-[#FF8C00]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="edit-bio" className="block text-xs font-medium text-[#D4D4D4]">
                Short Description (Optional)
              </label>
              <textarea
                id="edit-bio"
                rows={3}
                maxLength={500}
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B0F0C] border border-[#263329] text-sm text-[#F5F5F5] focus:outline-none focus:border-[#FF8C00]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="px-4 py-2 rounded-lg bg-[#1D2820] hover:bg-[#263329] text-sm font-medium text-[#F5F5F5] border border-[#2A372D]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={mutating}
                className="px-4 py-2 rounded-lg bg-[#FF8C00] hover:bg-[#FF6B00] text-[#0B0F0C] text-sm font-semibold disabled:opacity-50"
              >
                {mutating ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingMember)}
        title={`Delete ${deletingMember?.name ?? 'Member'}?`}
        description="Deleting this member will permanently remove their profile and any direct father_of or mother_of facts connected to them, triggering automatic inference recalculation."
        confirmLabel="Delete Member"
        busy={mutating}
        onCancel={() => setDeletingMember(null)}
        onConfirm={async () => {
          if (!deletingMember) return;
          await deleteMember(deletingMember.id);
          setDeletingMember(null);
        }}
      />
    </div>
  );
}
