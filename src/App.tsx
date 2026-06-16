import { useEffect, useMemo, useRef, useState } from 'react';

type TaskTag = 'Work' | 'Personal' | 'Health' | 'Study' | 'Chore';

type TaskPriority = 'Low' | 'Medium' | 'High';

type Recurrence = 'None' | 'Daily' | 'Weekly';

interface Task {
  id: string;
  title: string;
  completed: boolean;
  createdAt: string;
  dueDate?: string;
  priority?: TaskPriority;
  tag?: TaskTag;
  recurring?: Recurrence;
}

const pastelTags: Record<TaskTag, string> = {
  Work: 'var(--tag-work)',
  Personal: 'var(--tag-personal)',
  Health: 'var(--tag-health)',
  Study: 'var(--tag-study)',
  Chore: 'var(--tag-chore)',
};

const placeholderMessages = [
  'Nothing to do... suspicious.',
  'Your future self says thanks.',
  'All clear! Time for a little stretch.',
  'The bloom is calm today.',
];

const priorities: TaskPriority[] = ['Low', 'Medium', 'High'];
const tags: TaskTag[] = ['Work', 'Personal', 'Health', 'Study', 'Chore'];
const recurrences: Recurrence[] = ['None', 'Daily', 'Weekly'];

function useLocalStorageState<T>(key: string, initialValue: T) {
  const [state, setState] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValue;
    const stored = window.localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : initialValue;
  });

  useEffect(() => {
    window.localStorage.setItem(key, JSON.stringify(state));
  }, [key, state]);

  return [state, setState] as const;
}

function App() {
  const [tasks, setTasks] = useLocalStorageState<Task[]>('bloom.tasks', []);
  const [mode, setMode] = useLocalStorageState<'light' | 'dark'>('bloom.theme', 'light');
  const [query, setQuery] = useState('');
  const [activeView, setActiveView] = useState<'Today' | 'All' | 'Completed' | 'Categories'>('Today');
  const [showMood, setShowMood] = useLocalStorageState<boolean>('bloom.mood', true);
  const [mood, setMood] = useLocalStorageState<'😊' | '😌' | '🌿'>('bloom.moodValue', '😊');
  const [taskInput, setTaskInput] = useState('');
  const [selectedTag, setSelectedTag] = useState<TaskTag | 'All'>('All');
  const [selectedPriority, setSelectedPriority] = useState<TaskPriority | 'All'>('All');
  const [selectedRecurrence, setSelectedRecurrence] = useState<Recurrence | 'All'>('All');
  const [visibleMessage, setVisibleMessage] = useState(0);
  const [swipeState, setSwipeState] = useState<{ id: string; offset: number } | null>(null);
  const [confettiPieces, setConfettiPieces] = useState<{ id: number; left: number; delay: number; hue: number; rotation: number }[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const swipeStartX = useRef(0);
  const confettiTimeout = useRef<number | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setVisibleMessage((value) => (value + 1) % placeholderMessages.length);
    }, 9000);
    return () => window.clearInterval(interval);
  }, []);

  const today = new Date().toISOString().slice(0, 10);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const matchesQuery = task.title.toLowerCase().includes(query.toLowerCase());
      const matchesView =
        activeView === 'All' ||
        (activeView === 'Today' && (!task.dueDate || task.dueDate === today)) ||
        (activeView === 'Completed' && task.completed) ||
        (activeView === 'Categories' && selectedTag === 'All');

      const matchesTag = selectedTag === 'All' || task.tag === selectedTag;
      const matchesPriority = selectedPriority === 'All' || task.priority === selectedPriority;
      const matchesRecurrence = selectedRecurrence === 'All' || task.recurring === selectedRecurrence;

      return matchesQuery && matchesView && matchesTag && matchesPriority && matchesRecurrence;
    });
  }, [tasks, query, activeView, selectedTag, selectedPriority, selectedRecurrence, today]);

  const completedCount = tasks.filter((task) => task.completed).length;
  const streak = Math.min(7, Math.max(0, Math.floor(completedCount / 2)));
  const mascotMood = tasks.length === 0 ? 'sleepy' : completedCount === tasks.length ? 'confetti' : 'content';

  const addTask = () => {
    const trimmed = taskInput.trim();
    if (!trimmed) return;
    const newTask: Task = {
      id: crypto.randomUUID(),
      title: trimmed,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => [newTask, ...prev]);
    setTaskInput('');
    inputRef.current?.focus();
  };

  const triggerConfetti = () => {
    const pieces = Array.from({ length: 16 }, (_, index) => ({
      id: index,
      left: Math.random() * 100,
      delay: Math.random() * 0.25,
      hue: 280 + Math.random() * 80,
      rotation: Math.random() * 360,
    }));
    setConfettiPieces(pieces);
    if (confettiTimeout.current) {
      window.clearTimeout(confettiTimeout.current);
    }
    confettiTimeout.current = window.setTimeout(() => setConfettiPieces([]), 1800);
  };

  const toggleComplete = (id: string) => {
    setTasks((prev) =>
      prev.map((task) => {
        if (task.id !== id) return task;
        const wasCompleted = task.completed;
        const updated = { ...task, completed: !task.completed };
        if (!wasCompleted && updated.completed) {
          triggerConfetti();
        }
        return updated;
      })
    );
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((task) => task.id !== id));
  };

  const updateTask = (id: string, updates: Partial<Task>) => {
    setTasks((prev) => prev.map((task) => (task.id === id ? { ...task, ...updates } : task)));
  };

  const reorderTask = (sourceIndex: number, destIndex: number) => {
    if (destIndex < 0 || destIndex >= tasks.length) return;
    setTasks((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(sourceIndex, 1);
      copy.splice(destIndex, 0, moved);
      return copy;
    });
  };

  const handleTouchStart = (event: React.TouchEvent<HTMLLIElement>, id: string) => {
    swipeStartX.current = event.touches[0]?.clientX ?? 0;
    setSwipeState({ id, offset: 0 });
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLLIElement>, id: string) => {
    const currentX = event.touches[0]?.clientX ?? 0;
    const offset = Math.min(120, Math.max(-120, currentX - swipeStartX.current));
    setSwipeState({ id, offset });
  };

  const handleTouchEnd = (id: string) => {
    if (!swipeState || swipeState.id !== id) {
      setSwipeState(null);
      return;
    }
    const threshold = 80;
    if (swipeState.offset > threshold) {
      toggleComplete(id);
    } else if (swipeState.offset < -threshold) {
      deleteTask(id);
    }
    setSwipeState(null);
  };

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    addTask();
  };

  useEffect(() => {
    document.documentElement.dataset.theme = mode;
  }, [mode]);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-card">
          <div className="brand-mark">🌼</div>
          <div>
            <h1>Bloom</h1>
            <p>soft tasks, bright days.</p>
          </div>
        </div>

        <nav className="nav-links" aria-label="Main navigation">
          {['Today', 'All', 'Completed', 'Categories'].map((view) => (
            <button
              key={view}
              className={view === activeView ? 'nav-item active' : 'nav-item'}
              onClick={() => setActiveView(view as typeof activeView)}
            >
              {view}
            </button>
          ))}
        </nav>

        <div className="panel">
          <div className="panel-heading">Quick filters</div>
          <div className="pill-row">
            <button className={selectedTag === 'All' ? 'pill active' : 'pill'} onClick={() => setSelectedTag('All')}>
              All
            </button>
            {tags.map((tag) => (
              <button
                key={tag}
                className={selectedTag === tag ? 'pill active' : 'pill'}
                style={{ '--tag-color': pastelTags[tag] } as React.CSSProperties}
                onClick={() => setSelectedTag(tag)}
              >
                {tag}
              </button>
            ))}
          </div>
          <div className="pill-row">
            <select value={selectedPriority} onChange={(event) => setSelectedPriority(event.target.value as TaskPriority | 'All')}>
              <option value="All">Any priority</option>
              {priorities.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
            <select value={selectedRecurrence} onChange={(event) => setSelectedRecurrence(event.target.value as Recurrence | 'All')}>
              <option value="All">Any rhythm</option>
              {recurrences.map((recurrence) => (
                <option key={recurrence} value={recurrence}>
                  {recurrence}
                </option>
              ))}
            </select>
          </div>
        </div>

        {showMood && (
          <div className="panel mood-panel">
            <div className="panel-heading">Mood check-in</div>
            <div className="mood-row">
              {['😊', '😌', '🌿'].map((option) => (
                <button
                  key={option}
                  className={mood === option ? 'mood-button active' : 'mood-button'}
                  onClick={() => setMood(option as typeof mood)}
                >
                  {option}
                </button>
              ))}
            </div>
            <label className="toggle-row">
              <input type="checkbox" checked={showMood} onChange={() => setShowMood((value) => !value)} />
              Show mood card
            </label>
          </div>
        )}

        <div className="theme-toggle">
          <span>Light</span>
          <button onClick={() => setMode(mode === 'light' ? 'dark' : 'light')} aria-label="Toggle theme">
            {mode === 'light' ? '🌙' : '☀️'}
          </button>
          <span>Dark</span>
        </div>
      </aside>

      <main className="main-content">
        <section className="hero-card">
          <div>
            <p className="eyebrow">Good day, Bloom buddy</p>
            <h2>Today’s sunshine plan</h2>
            <p className="hero-copy">A calm space for your tasks, with gentle reminders and pastel energy.</p>
          </div>
          <div className={`mascot-card ${mascotMood}`}>
            <div className="mascot-face">{mascotMood === 'confetti' ? '🎉' : mascotMood === 'sleepy' ? '😴' : '😊'}</div>
            <p>{mascotMood === 'sleepy' ? 'Quiet world...' : mascotMood === 'confetti' ? 'All done! Bloom time!' : 'Nice progress today.'}</p>
          </div>
        </section>

        <section className="task-panel">
          <div className="task-header">
            <div>
              <h3>{activeView === 'Today' ? 'Today’s Tasks' : activeView}</h3>
              <p>{completedCount} completed • {tasks.length} total</p>
            </div>
            <button className="streak-pill">🔥 {streak} day streak</button>
          </div>

          <form className="task-input-group" onSubmit={onSubmit}>
            <label htmlFor="new-task" className="sr-only">
              Add a new task
            </label>
            <input
              id="new-task"
              ref={inputRef}
              value={taskInput}
              onChange={(event) => setTaskInput(event.target.value)}
              placeholder="Add a task, then press Enter"
            />
            <button type="submit" aria-label="Add task">+</button>
          </form>

          <div className="search-row">
            <input
              type="search"
              placeholder="Search tasks"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          {filteredTasks.length === 0 ? (
            <div className="empty-state">
              <span className="empty-emoji">🌷</span>
              <h4>{placeholderMessages[visibleMessage]}</h4>
              <p>Add a tiny task to see this page bloom.</p>
            </div>
          ) : (
            <ul className="task-list">
              {filteredTasks.map((task, index) => (
                <li
                  key={task.id}
                  className={`task-item ${task.completed ? 'completed' : ''} ${swipeState?.id === task.id ? 'swiping' : ''}`}
                  draggable
                  onDragStart={(event) => event.dataTransfer.setData('text/plain', String(index))}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    const sourceIndex = Number(event.dataTransfer.getData('text/plain'));
                    reorderTask(sourceIndex, index);
                  }}
                  onTouchStart={(event) => handleTouchStart(event, task.id)}
                  onTouchMove={(event) => handleTouchMove(event, task.id)}
                  onTouchEnd={() => handleTouchEnd(task.id)}
                  style={{ transform: swipeState?.id === task.id ? `translateX(${swipeState.offset}px)` : undefined }}
                >
                  <button className="checkbox" onClick={() => toggleComplete(task.id)} aria-label={`Mark ${task.title} complete`}>
                    {task.completed ? '✓' : ''}
                  </button>
                  <div className="task-body">
                    <div className="task-title-row">
                      <span className="task-title">{task.title}</span>
                      {task.recurring && task.recurring !== 'None' ? <span className="badge">{task.recurring}</span> : null}
                    </div>
                    <div className="task-meta">
                      {task.dueDate ? <span className="meta-pill">Due {task.dueDate}</span> : null}
                      {task.priority ? <span className="meta-pill">{task.priority}</span> : null}
                      {task.tag ? (
                        <span className="tag-pill" style={{ '--tag-color': pastelTags[task.tag] } as React.CSSProperties}>
                          {task.tag}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="task-actions">
                    <button
                      className="icon-button"
                      onClick={() =>
                        updateTask(task.id, {
                          priority: task.priority === 'High' ? 'Low' : task.priority === 'Low' ? 'Medium' : 'High',
                        })
                      }
                      title="Cycle priority"
                    >
                      ⚡
                    </button>
                    <button className="icon-button" onClick={() => deleteTask(task.id)} title="Delete task">
                      ✕
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        {confettiPieces.length > 0 && (
          <div className="confetti-wrap" aria-hidden="true">
            {confettiPieces.map((piece) => (
              <span
                key={piece.id}
                className="confetti-piece"
                style={{
                  left: `${piece.left}%`,
                  background: `hsl(${piece.hue}, 80%, 72%)`,
                  transform: `rotate(${piece.rotation}deg)`,
                  animationDelay: `${piece.delay}s`,
                }}
              />
            ))}
          </div>
        )}
        <button className="mobile-add" type="button" onClick={() => inputRef.current?.focus()} aria-label="Add new task">
          +
        </button>
      </main>
    </div>
  );
}

export default App;
