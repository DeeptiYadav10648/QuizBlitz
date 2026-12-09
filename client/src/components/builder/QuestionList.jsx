import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Copy, GripVertical, Plus, Trash2 } from 'lucide-react';
import Button from '../common/Button.jsx';

function SortableQuestionItem({
  question,
  index,
  selected,
  onSelect,
  onDuplicate,
  onDelete
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: question._uid
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onSelect}
      className={`group flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 transition ${
        selected
          ? 'border-violet-400 bg-violet-500/20'
          : 'border-white/10 bg-white/5 hover:bg-white/10'
      } ${isDragging ? 'opacity-60 shadow-2xl' : ''}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        onClick={e => e.stopPropagation()}
        className="cursor-grab rounded p-1 text-slate-400 hover:text-white active:cursor-grabbing"
        aria-label="Drag to reorder"
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-violet-300">
            Q{index + 1} · {question.type}
          </span>
          <span className="text-[11px] text-slate-400">{question.timeLimitSec}s</span>
        </div>
        <p className="truncate text-xs font-medium text-white">
          {question.text?.trim() || 'Untitled question'}
        </p>
      </div>

      <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
        <button
          type="button"
          onClick={e => {
            e.stopPropagation();
            onDuplicate();
          }}
          className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          title="Duplicate question"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={e => {
            e.stopPropagation();
            onDelete();
          }}
          className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
          title="Delete question"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export default function QuestionList({
  questions,
  selectedIndex,
  onSelect,
  onReorder,
  onAdd,
  onDuplicate,
  onDelete
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const handleDragEnd = event => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = questions.findIndex(q => q._uid === active.id);
    const newIndex = questions.findIndex(q => q._uid === over.id);
    if (oldIndex !== -1 && newIndex !== -1) {
      onReorder(arrayMove(questions, oldIndex, newIndex), newIndex);
    }
  };

  return (
    <div className="arena-glass flex flex-col gap-3 rounded-2xl p-4 h-fit">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200">
          Questions ({questions.length})
        </h2>
        <Button size="sm" onClick={onAdd}>
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={questions.map(q => q._uid)} strategy={verticalListSortingStrategy}>
          <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
            {questions.map((q, idx) => (
              <SortableQuestionItem
                key={q._uid}
                question={q}
                index={idx}
                selected={idx === selectedIndex}
                onSelect={() => onSelect(idx)}
                onDuplicate={() => onDuplicate(idx)}
                onDelete={() => onDelete(idx)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
