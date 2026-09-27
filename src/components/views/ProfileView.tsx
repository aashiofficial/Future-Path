import React, { useState } from 'react';
import {
  Upload,
  Plus,
  Trash2,
  Globe,
  GraduationCap,
  Briefcase,
  FolderGit2,
  Sparkles
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { CandidateSkill } from '../../types/profile';
import { Button } from '../common/Button';
import { AIEnrichmentStatus, type AIStatusTone } from '../common/AIEnrichmentStatus';
import { ResumeReviewModal } from '../profile/ResumeReviewModal';

async function loadSampleResume(): Promise<Blob | null> {
  // In a real build this would be a bundled static asset. For now it
  // returns null so the app can still run without the sample file on disk.
  try {
    const res = await fetch('/samples/Alex_Chen_NewGrad_2026_Updated.pdf');
    if (!res.ok) return null;
    return await res.blob();
  } catch {
    return null;
  }
}

export const ProfileView: React.FC = () => {
  const {
    profile,
    updateProfile,
    addSkill,
    removeSkill,
    processResumeUpload,
    pendingReview,
    aiHealth,
    showToast,
  } = useApp();

  // The backend 'mock' provider is a deterministic echo — never advertise it
  // as "AI Enhanced"; only a real provider earns that badge.
  const mockProvider = aiHealth?.provider === 'mock';
  const aiTone: AIStatusTone =
    pendingReview?.aiStatus === 'ran' && !mockProvider
      ? 'enhanced'
      : pendingReview?.aiStatus === 'failed'
        ? 'failed'
        : aiHealth?.configured || mockProvider
          ? 'deterministic'
          : 'unavailable';

  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCategory, setNewSkillCategory] = useState<CandidateSkill['category']>('backend');
  const [newSkillProficiency, setNewSkillProficiency] = useState<CandidateSkill['proficiency']>('proficient');
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;

    addSkill({
      name: newSkillName.trim(),
      category: newSkillCategory,
      proficiency: newSkillProficiency,
      verified: true,
      yearsExperience: 1,
    });
    setNewSkillName('');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      await processResumeUpload(file);
      e.target.value = '';
      setReviewOpen(true); // review modal opens as soon as parsing produces pending changes
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Resume parsing failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-ink-500/70 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-mono uppercase px-2 py-0.5 rounded bg-lime-400/10 text-lime-400 border border-lime-400/20 font-semibold">
              Candidate Profile
            </span>
            <span className="text-xs text-grey font-mono">
              Structured Index v2.1
            </span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-ivory">
            Structured Candidate Profile
          </h2>
          <p className="text-sm text-grey mt-1">
            Manage your parsed resume data, verified technical skills, target roles, and portfolio proof.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-ink-800 border border-ink-500 font-mono text-xs text-ivory/80">
            <span>Completeness:</span>
            <strong className="text-lime-400">{profile.profileCompleteness}%</strong>
          </div>
        </div>
      </div>

      {/* Resume Upload Dropzone */}
      <div className="flex justify-end">
        <AIEnrichmentStatus tone={aiTone} />
      </div>
      {pendingReview && pendingReview.changes.length > 0 && (
        <button
          type="button"
          onClick={() => setReviewOpen(true)}
          className="w-full flex items-center justify-between gap-4 p-4 rounded-xl border border-lime-400/40 bg-lime-400/5 hover:bg-lime-400/10 transition-all text-left group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-lime-400/10 border border-lime-400/30 flex items-center justify-center text-lime-400 shrink-0">
              <Sparkles size={16} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ivory">
                Review changes from your resume
              </p>
              <p className="text-xs text-grey truncate">
                {pendingReview.changes.length} proposed change{pendingReview.changes.length === 1 ? '' : 's'} from{' '}
                <span className="font-mono">{pendingReview.source.fileName}</span> awaiting your review.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-lime-400 text-ink-900 shrink-0 group-hover:bg-lime-300 transition-colors">
            <Sparkles size={13} />
            Review
          </span>
        </button>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={async (e) => {
          e.preventDefault();
          setIsDragOver(false);
          const file = e.dataTransfer.files?.[0];
          if (!file) return;

          setUploading(true);
          try {
            await processResumeUpload(file);
            setReviewOpen(true);
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Resume parsing failed.');
          } finally {
            setUploading(false);
          }
        }}
        className={`p-6 rounded-2xl border-2 border-dashed transition-all text-center space-y-3 ${
          isDragOver
            ? 'border-lime-400 bg-lime-400/5'
            : 'border-ink-500 bg-ink-800/50 hover:border-ink-400'
        }`}
      >
        <div className="w-12 h-12 rounded-xl bg-ink-700 flex items-center justify-center mx-auto text-lime-400 border border-ink-500/60">
          <Upload size={20} />
        </div>

        <div>            <h3 className="text-sm font-semibold text-ivory">
            {profile.resumeFileName ? `Active Resume: ${profile.resumeFileName}` : 'Upload your resume'}
          </h3>
              <p className="text-xs text-grey mt-0.5">
            {profile.resumeUploadedAt ? `Indexed ${profile.resumeUploadedAt}. Drag and drop a new PDF or DOCX to re-parse.` : 'Drag and drop your PDF or DOCX file to extract technical skills and experience. Changes are proposed for review — nothing is applied automatically.'}
          </p>
          {profile.lastParsedNotes && profile.lastParsedNotes.length > 0 && !pendingReview && (
            <div className="mt-3 space-y-1">
              {profile.lastParsedNotes.map((note, i) => (
                <p key={i} className="text-[11px] text-lime-400 font-mono">{note}</p>
              ))}
            </div>
          )}
        </div>          <div className="flex items-center justify-center gap-3 pt-2">
          <label className="relative cursor-pointer group">
            <span className={`inline-flex items-center justify-center font-medium transition-all text-xs px-3 py-1.5 rounded-lg shadow-sm ${uploading ? 'bg-ink-700 text-grey cursor-not-allowed' : 'bg-ivory text-ink-900 group-hover:bg-ivory/90 active:bg-ivory'}`}>
              {uploading ? 'Parsing resume…' : 'Upload New Resume'}
            </span>
            {/* The input itself is the click surface: it transparently fills the
                visible button (opacity-0, not display:none/sr-only, which make
                it unclickable and never open a file chooser). */}
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleFileUpload}
              disabled={uploading}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </label>

          <Button
            variant="outline"
            size="xs"
            disabled={uploading}
            onClick={async () => {
              const blob = await loadSampleResume();
              if (!blob) {
                showToast('Sample resume unavailable right now.');
                return;
              }
              const file = new File([blob], 'Alex_Chen_NewGrad_2026_Updated.pdf', { type: 'application/pdf' });
              await processResumeUpload(file);
              setReviewOpen(true);
            }}
          >
            {uploading ? 'Parsing…' : 'Load Sample CS Resume'}
          </Button>
        </div>
      </div>

      {/* Profile Overview & Target Roles */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Bio & Experience */}
        <div className="lg:col-span-2 space-y-6">
          {/* Personal Info & Summary */}
          <div className="p-6 rounded-xl border border-ink-500 bg-ink-800/70 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-ink-500">
              <div>
                <h3 className="text-base font-bold text-ivory">{profile.fullName}</h3>
                <p className="text-xs text-grey">{profile.headline}</p>
              </div>
              <span className="text-xs font-mono text-grey">{profile.location}</span>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-semibold text-grey uppercase font-mono tracking-wider">
                Candidate Executive Summary
              </span>
              <p className="text-xs text-ivory/90 leading-relaxed">
                {profile.summary}
              </p>
            </div>

            {/* Links */}
            <div className="flex items-center gap-4 pt-2 text-xs text-grey">
              {profile.github && (
                <a
                  href={profile.github}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 hover:text-lime-400 transition-colors"
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                  </svg>
                  <span>{profile.github.replace(/^https?:\/\/[^/]*github\.com\//i, '').replace(/\/$/, '') || 'GitHub'}</span>
                </a>
              )}
              {profile.linkedin && (
              <a
                href={profile.linkedin}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 hover:text-lime-400 transition-colors"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                </svg>
                <span>LinkedIn Profile</span>
              </a>
              )}
              {profile.portfolio && (
              <a
                href={profile.portfolio}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 hover:text-lime-400 transition-colors"
              >
                <Globe size={14} />
                <span>{profile.portfolio.replace(/^https?:\/\//, '').replace(/\/$/, '') || 'Portfolio'}</span>
              </a>
              )}
            </div>
          </div>

          {/* Work Experience */}
          <div className="p-6 rounded-xl border border-ink-500 bg-ink-800/70 space-y-4">
            <div className="flex items-center gap-2">
              <Briefcase size={16} className="text-lime-400" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-ivory/90 font-mono">
                Work Experience
              </h3>
            </div>

            <div className="space-y-5">
              {profile.experience.map((exp) => (
                <div key={exp.id} className="space-y-2 border-l-2 border-ink-500 pl-4 relative">
                  <span className="w-2 h-2 rounded-full bg-lime-400 absolute -left-[5px] top-1.5" />
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-ivory">{exp.role}</h4>
                      <p className="text-xs text-lime-400 font-medium">{exp.company} • {exp.location}</p>
                    </div>
                    <span className="text-[11px] font-mono text-grey">
                      {exp.startDate} - {exp.endDate}
                    </span>
                  </div>

                  <ul className="space-y-1 text-xs text-grey list-disc pl-4">
                    {exp.description.map((desc, i) => (
                      <li key={i}>{desc}</li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap gap-1 pt-1">
                    {exp.technologies.map((t) => (
                      <span key={t} className="text-[10px] font-mono px-2 py-0.5 rounded bg-ink-700 text-ivory/80">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Academic Pedigree */}
          <div className="p-6 rounded-xl border border-ink-500 bg-ink-800/70 space-y-4">
            <div className="flex items-center gap-2">
              <GraduationCap size={16} className="text-periwinkle-300" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-ivory/90 font-mono">
                Education & Degree
              </h3>
            </div>

            {profile.education.map((edu) => (
              <div key={edu.id} className="space-y-2 text-xs">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-bold text-ivory">{edu.institution}</h4>
                    <p className="text-grey">{edu.degree} (GPA: {edu.gpa})</p>
                  </div>
                  <span className="font-mono text-grey">{edu.graduationYear}</span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {edu.coursework.map((course) => (
                    <span key={course} className="text-[11px] px-2 py-0.5 rounded bg-ink-700/80 text-ivory/80 border border-ink-500/50">
                      {course}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Featured GitHub Projects */}
          <div className="p-6 rounded-xl border border-ink-500 bg-ink-800/70 space-y-4">
            <div className="flex items-center gap-2">
              <FolderGit2 size={16} className="text-periwinkle-300" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-ivory/90 font-mono">
                Featured Projects & Repositories
              </h3>
            </div>

            <div className="space-y-4">
              {profile.projects.map((proj) => (
                <div key={proj.id} className="p-4 rounded-lg bg-ink-800 border border-ink-500 space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-ivory">{proj.title}</h4>
                      <p className="text-[11px] text-grey mt-0.5">{proj.role}</p>
                    </div>
                    {proj.repoUrl && (
                      <a
                        href={proj.repoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-grey hover:text-lime-400 flex items-center gap-1 text-[11px]"
                      >
                        <FolderGit2 size={12} />
                        <span>Source</span>
                      </a>
                    )}
                  </div>

                  <p className="text-xs text-ivory/90 leading-relaxed">{proj.summary}</p>
                  {proj.metrics && (
                    <p className="text-[11px] text-lime-400 font-mono font-medium">
                      Impact: {proj.metrics}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-1 pt-1">
                    {proj.skills.map((s) => (
                      <span key={s} className="text-[10px] font-mono px-2 py-0.5 rounded bg-ink-700 text-ivory/80">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right 1 Column: Skills Manager & Target Roles */}
        <div className="space-y-6">
          {/* Target Roles Card */}
          <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">
              Target Career Tracks
            </h3>
            <div className="space-y-1.5">
              {profile.targetRoles.map((role, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-lg bg-ink-800 border border-ink-500 text-xs font-medium text-ivory/90 flex items-center gap-2"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-lime-400" />
                  <span>{role}</span>
                </div>
              ))}
            </div>
            <div className="pt-2 text-[11px] text-grey font-mono">
              Expected Base Range: {profile.expectedSalaryRange}
            </div>
          </div>

          {/* Verified Skills Manager */}
          <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">
                Skills & Tech Stack ({profile.skills.length})
              </h3>
              <span className="text-[10px] text-lime-400 font-mono">
                {profile.skills.filter(s => s.verified).length} Verified
              </span>
            </div>

            {/* Add Skill Form */}
            <form onSubmit={handleAddSkill} className="space-y-2 pt-1 border-t border-ink-500">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Add skill (e.g. GraphQL, Rust)"
                  value={newSkillName}
                  onChange={(e) => setNewSkillName(e.target.value)}
                  className="flex-1 bg-ink-800 border border-ink-500 rounded-lg px-3 py-1.5 text-xs text-ivory placeholder-grey focus:outline-none focus:border-ink-400"
                />
                <Button variant="lime" size="xs" type="submit">
                  <Plus size={14} />
                </Button>
              </div>

              <div className="flex gap-2 text-xs">
                <select
                  value={newSkillCategory}
                  onChange={(e) => setNewSkillCategory(e.target.value as any)}
                  className="bg-ink-800 border border-ink-500 rounded px-2 py-1 text-[11px] text-ivory/90 flex-1"
                >
                  <option value="frontend">Frontend</option>
                  <option value="backend">Backend</option>
                  <option value="ai_ml">AI / ML</option>
                  <option value="database">Database</option>
                  <option value="devops">DevOps</option>
                  <option value="marketing">Marketing</option>
                  <option value="business">Business</option>
                  <option value="design">Design</option>
                  <option value="tools">Tools</option>
                </select>

                <select
                  value={newSkillProficiency}
                  onChange={(e) => setNewSkillProficiency(e.target.value as any)}
                  className="bg-ink-800 border border-ink-500 rounded px-2 py-1 text-[11px] text-ivory/90 flex-1"
                >
                  <option value="familiar">Familiar</option>
                  <option value="proficient">Proficient</option>
                  <option value="expert">Expert</option>
                </select>
              </div>
            </form>

            {/* Skill Tags List */}
            <div className="space-y-1.5 pt-2 max-h-96 overflow-y-auto">
              {profile.skills.map((skill) => (
                <div
                  key={skill.name}
                  className="flex items-center justify-between p-2 rounded-lg bg-ink-800 border border-ink-500/70 text-xs group"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-ivory/90">{skill.name}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-ink-700 text-grey">
                      {skill.proficiency}
                    </span>
                  </div>

                  <button
                    onClick={() => removeSkill(skill.name)}
                    className="text-grey/70 hover:text-coral transition-colors opacity-0 group-hover:opacity-100 p-1"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Resume changes review modal (generated from the pending diff) */}
      {reviewOpen && (
        <ResumeReviewModal onClose={() => setReviewOpen(false)} />
      )}
    </div>
  );
};
