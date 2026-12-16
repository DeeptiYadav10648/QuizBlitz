import { useState } from 'react';
import { Check, ImagePlus, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { quizService } from '../../../../services/quizService.js';
import { getAnswerTheme } from '../../utils/colors.js';
import Card from '../../../../components/common/Card.jsx';
import Button from '../common/Button.jsx';

export default function QuestionEditor({ question, questionNumber, onChange, validationError }) {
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
    <Card className="builder-editor space-y-5 p-4 sm:p-5">
      <div className="builder-editor-heading">
        <h2 className="builder-panel-heading">{questionNumber ? `Question ${questionNumber}` : 'Question'}</h2>
        <span>{question.timeLimitSec}s</span>
      </div>
      {validationError && (
        <div role="alert" className="builder-validation">
          {validationError}
        </div>
      )}

      {/* Question text */}
      <div className="space-y-1.5">
        <label htmlFor="builder-prompt" className="builder-field-title">
          Question Prompt
        </label>
        <textarea
          id="builder-prompt"
          rows={3}
          maxLength={500}
          placeholder="What should players answer?"
          value={question.text}
          onChange={e => onChange({ ...question, text: e.target.value })}
          className="w-full rounded-2xl border border-violet-400/25 bg-[#0F0A2D]/90 p-3.5 text-base font-semibold text-white placeholder-slate-400 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-500/30"
        />
      </div>

      {/* Image */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="builder-image" className="builder-field-title">
            Question image <span className="builder-optional">(optional)</span>
          </label>
          <label className="builder-file">
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            {uploadingImage ? 'Uploading...' : 'Upload Image'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={uploadingImage}
              onChange={handleImageFile}
            />
          </label>
        </div>

        <input
          id="builder-image"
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
        <section aria-labelledby="builder-answers" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="builder-answers" className="builder-field-title">
              Accepted answers
            </h3>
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
                  aria-label={`Accepted answer ${idx + 1}`}
                  value={ans}
                  onChange={e => updateAcceptedAnswer(idx, e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-emerald-400/30 bg-[#181925] px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none focus:border-emerald-400"
                />
                {question.acceptedAnswers.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove accepted answer ${idx + 1}`}
                    onClick={() => removeAcceptedAnswer(idx)}
                    className="rounded-xl p-2 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      ) : (
        <section aria-labelledby="builder-options" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 id="builder-options" className="builder-field-title">Answer options</h3>
              <p className="builder-optional text-xs">
                {question.type === 'POLL'
                  ? 'Polls have no correct answer.'
                  : question.type === 'MULTI'
                    ? 'Mark at least two correct answers.'
                    : 'Mark one correct answer.'}
              </p>
            </div>
            {question.type !== 'TRUE_FALSE' && question.options.length < 4 && (
              <Button size="sm" variant="secondary" onClick={addOption}>
                <Plus className="h-3.5 w-3.5" /> Add Option
              </Button>
            )}
          </div>

          <div className="builder-options">
            {question.options.map((opt, idx) => {
              const theme = getAnswerTheme(idx);
              return (
                <div
                  key={opt.id}
                  className="builder-option"
                  data-correct={opt.isCorrect}
                >
                  <span
                    style={{ backgroundColor: theme.color, color: theme.ink }}
                    className="builder-option-shape"
                    aria-hidden="true"
                  >
                    {theme.shape}
                  </span>

                  <input
                    type="text"
                    maxLength={200}
                    placeholder={`Option ${idx + 1}`}
                    aria-label={`Option ${idx + 1}`}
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
                      aria-pressed={opt.isCorrect}
                      className="builder-correct"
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
        </section>
      )}
    </Card>
  );
}
