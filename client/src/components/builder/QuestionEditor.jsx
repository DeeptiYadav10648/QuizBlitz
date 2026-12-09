import { useState } from 'react';
import { Check, ImagePlus, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { quizService } from '../../services/quizService.js';
import { getAnswerTheme } from '../../utils/colors.js';
import Card from '../common/Card.jsx';
import Button from '../common/Button.jsx';

export default function QuestionEditor({ question, onChange, validationError }) {
  const [uploadingImage, setUploadingImage] = useState(false);

  if (!question) {
    return (
      <Card className="p-8 text-center text-sm text-slate-300">
        Select or add a question to start editing.
      </Card>
    );
  }

  const updateOption = (idx, patch) => {
    const nextOptions = question.options.map((opt, i) => (i === idx ? { ...opt, ...patch } : opt));
    onChange({ ...question, options: nextOptions });
  };

  const setCorrectSingle = idx => {
    const nextOptions = question.options.map((opt, i) => ({
      ...opt,
      isCorrect: i === idx
    }));
    onChange({ ...question, options: nextOptions });
  };

  const addOption = () => {
    if (question.options.length >= 4) return;
    const id = `opt_${Date.now().toString(36)}_${question.options.length}`;
    onChange({
      ...question,
      options: [...question.options, { id, text: '', isCorrect: false }]
    });
  };

  const removeOption = idx => {
    if (question.options.length <= 2) return;
    onChange({
      ...question,
      options: question.options.filter((_, i) => i !== idx)
    });
  };

  const handleImageFile = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const { url } = await quizService.uploadImage(file);
      onChange({ ...question, imageUrl: url });
      toast.success('Question image uploaded');
    } catch (err) {
      toast.error(
        err.code === 'MEDIA_UNAVAILABLE'
          ? 'Cloudinary is not configured on the server. Paste an HTTPS image URL instead.'
          : err.message
      );
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const updateAcceptedAnswer = (idx, value) => {
    const next = question.acceptedAnswers.map((ans, i) => (i === idx ? value : ans));
    onChange({ ...question, acceptedAnswers: next });
  };

  const addAcceptedAnswer = () => {
    if (question.acceptedAnswers.length >= 20) return;
    onChange({ ...question, acceptedAnswers: [...question.acceptedAnswers, ''] });
  };

  const removeAcceptedAnswer = idx => {
    if (question.acceptedAnswers.length <= 1) return;
    onChange({
      ...question,
      acceptedAnswers: question.acceptedAnswers.filter((_, i) => i !== idx)
    });
  };

  return (
    <Card className="space-y-5 p-6">
      {validationError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-200">
          {validationError}
        </div>
      )}

      {/* Question text */}
      <div className="space-y-1.5">
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
          Question Prompt
        </label>
        <textarea
          rows={3}
          maxLength={500}
          placeholder="Ask something crisp and classroom-friendly..."
          value={question.text}
          onChange={e => onChange({ ...question, text: e.target.value })}
          className="w-full rounded-2xl border border-violet-400/25 bg-[#0F0A2D]/90 p-3.5 text-base font-semibold text-white placeholder-slate-400 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-500/30"
        />
      </div>

      {/* Image */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Question Image (Optional)
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15">
            <ImagePlus className="h-4 w-4" />
            {uploadingImage ? 'Uploading...' : 'Upload Image'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              disabled={uploadingImage}
              onChange={handleImageFile}
            />
          </label>
        </div>

        <input
          type="url"
          placeholder="https://... (or upload above)"
          value={question.imageUrl || ''}
          onChange={e => onChange({ ...question, imageUrl: e.target.value })}
          className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 px-3.5 py-2 text-xs text-white placeholder-slate-400 outline-none focus:border-violet-400"
        />

        {question.imageUrl && (
          <div className="relative inline-block overflow-hidden rounded-xl border border-white/15">
            <img
              src={question.imageUrl}
              alt="Question preview"
              className="max-h-40 object-contain bg-black/30"
            />
          </div>
        )}
      </div>

      {/* Answer Options or Type Answer */}
      {question.type === 'TYPE_ANSWER' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Accepted Short Answers (Case & Spacing Normalized)
            </label>
            <Button
              size="sm"
              variant="secondary"
              onClick={addAcceptedAnswer}
              disabled={question.acceptedAnswers.length >= 20}
            >
              <Plus className="h-3.5 w-3.5" /> Add Variant
            </Button>
          </div>
          <div className="space-y-2">
            {question.acceptedAnswers.map((ans, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={200}
                  placeholder={`Accepted answer #${idx + 1}`}
                  value={ans}
                  onChange={e => updateAcceptedAnswer(idx, e.target.value)}
                  className="flex-1 rounded-xl border border-emerald-400/30 bg-[#0F0A2D]/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none focus:border-emerald-400"
                />
                {question.acceptedAnswers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeAcceptedAnswer(idx)}
                    className="rounded-xl p-2 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Options{' '}
              {question.type === 'POLL'
                ? '(Poll — no correct option)'
                : question.type === 'MULTI'
                  ? '(Select 2+ correct options)'
                  : '(Mark 1 correct option)'}
            </label>
            {question.type !== 'TRUE_FALSE' && question.options.length < 4 && (
              <Button size="sm" variant="secondary" onClick={addOption}>
                <Plus className="h-3.5 w-3.5" /> Add Option
              </Button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {question.options.map((opt, idx) => {
              const theme = getAnswerTheme(idx);
              return (
                <div
                  key={opt.id}
                  style={{ borderColor: opt.isCorrect ? '#34D399' : theme.border }}
                  className="flex items-center gap-2 rounded-2xl border bg-[#0F0A2D]/90 p-2.5"
                >
                  <span
                    style={{ backgroundColor: theme.color }}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg text-white"
                  >
                    {theme.shape}
                  </span>

                  <input
                    type="text"
                    maxLength={200}
                    placeholder={`Option ${idx + 1}`}
                    value={opt.text}
                    onChange={e => updateOption(idx, { text: e.target.value })}
                    className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-white placeholder-slate-400 outline-none"
                  />

                  {question.type !== 'POLL' && (
                    <button
                      type="button"
                      onClick={() =>
                        question.type === 'MULTI'
                          ? updateOption(idx, { isCorrect: !opt.isCorrect })
                          : setCorrectSingle(idx)
                      }
                      title="Toggle correct answer"
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
                        opt.isCorrect
                          ? 'border-emerald-400 bg-emerald-500 text-white'
                          : 'border-white/20 bg-white/5 text-slate-400 hover:border-white/40'
                      }`}
                    >
                      <Check className="h-4 w-4 stroke-[3]" />
                    </button>
                  )}

                  {question.type !== 'TRUE_FALSE' && question.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(idx)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                      title="Remove option"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}
