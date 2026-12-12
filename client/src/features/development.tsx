import { useState, type FormEvent } from 'react';
import { Check, Plus, Target } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSearchParams } from 'react-router-dom';
import { useWorkspace } from '@/app/workspace';
import { Badge, Card, Empty, FormActions, FormField, PageTitle } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { dateKey, formatDay } from '@/data/selectors';
import { ratingNames, type Evaluation, type Ratings } from '@/data/types';

function EvalForm({ playerId, close }: { playerId: string; close: () => void }) {
  const { pending, run } = useWorkspace();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const scores = Object.fromEntries(ratingNames.map((name) => [name, Number(form.get(name))])) as Ratings;
    const text = (name: string) => String(form.get(name) ?? '').trim();
    if (
      await run(
        {
          type: 'evaluation.add',
          value: {
            playerId,
            scores,
            feedback: text('feedback'),
            strengths: text('strengths'),
            improvements: text('improvements'),
          },
        },
        'Evaluation saved',
      )
    )
      close();
  }
  return (
    <Modal
      title="New player evaluation"
      description="Rate each skill from 1 to 10 using your coaching assessment."
      onClose={close}
      wide
    >
      <form className="form-grid" onSubmit={submit}>
        {ratingNames.map((name) => (
          <FormField key={name} label={name}>
            <input name={name} type="number" min="1" max="10" required />
          </FormField>
        ))}
        <FormField label="Coach feedback" full>
          <textarea name="feedback" required rows={3} />
        </FormField>
        <FormField label="Strengths">
          <textarea name="strengths" rows={2} />
        </FormField>
        <FormField label="Areas for improvement">
          <textarea name="improvements" rows={2} />
        </FormField>
        <FormActions cancel={close} pending={pending} save="Save evaluation" />
      </form>
    </Modal>
  );
}

function GoalForm({ playerId, close }: { playerId: string; close: () => void }) {
  const { run, pending } = useWorkspace();
  return (
    <Modal title="Add development goal" onClose={close}>
      <form
        className="form-grid"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          if (
            await run(
              {
                type: 'goal.save',
                value: {
                  playerId,
                  target: String(form.get('target')).trim(),
                  due: String(form.get('due') ?? ''),
                  completed: false,
                },
              },
              'Goal added',
            )
          )
            close();
        }}
      >
        <FormField label="Development target" full>
          <textarea name="target" rows={3} required />
        </FormField>
        <FormField label="Target date">
          <input type="date" name="due" min={dateKey()} />
        </FormField>
        <FormActions cancel={close} pending={pending} save="Add goal" />
      </form>
    </Modal>
  );
}

function average(evaluation: Evaluation) {
  const scores = Object.values(evaluation.scores);
  return Number((scores.reduce((total, score) => total + score, 0) / scores.length).toFixed(1));
}

export function Development() {
  const { work, user, run, pending } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const [selectedEval, setSelectedEval] = useState('');
  const [dialog, setDialog] = useState<'evaluation' | 'goal' | null>(null);
  const [table, setTable] = useState(false);
  const available = work.players.filter((player) => player.active || player.id === params.get('player'));
  const player = available.find((person) => person.id === params.get('player')) ?? available[0];
  const evaluations = work.evaluations
    .filter((record) => record.playerId === player?.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const active = evaluations.find((record) => record.id === selectedEval) ?? evaluations[0];
  const previous = active ? evaluations[evaluations.indexOf(active) + 1] : undefined;
  const goals = work.goals.filter((goal) => goal.playerId === player?.id);
  const canEdit = player?.active && (user.role === 'administrator' || user.role === 'coach');
  return (
    <>
      <PageTitle
        title="Player development"
        subtitle="Track coach assessments, feedback, and individual goals."
        actions={
          canEdit && (
            <Button onClick={() => setDialog('evaluation')}>
              <Plus size={18} /> New evaluation
            </Button>
          )
        }
      />
      {player ? (
        <>
          <div className="toolbar standalone">
            <label>
              Player{' '}
              <select
                aria-label="Player for development"
                value={player.id}
                onChange={(event) => {
                  setParams({ player: event.target.value });
                  setSelectedEval('');
                }}
              >
                {available.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            {active && (
              <label>
                Evaluation{' '}
                <select
                  aria-label="Evaluation date"
                  value={active.id}
                  onChange={(event) => setSelectedEval(event.target.value)}
                >
                  {evaluations.map((item) => (
                    <option key={item.id} value={item.id}>
                      {formatDay(item.date)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {active ? (
            <>
              <div className="equal-grid">
                <Card
                  title="Skill profile"
                  subtitle="Coach ratings on a 1–10 scale"
                  actions={
                    <Button size="sm" variant="ghost" onClick={() => setTable(!table)}>
                      {table ? 'Hide scores' : 'View scores'}
                    </Button>
                  }
                >
                  <div className="radar-area" role="img" aria-label="Radar chart of ten coach ratings">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart
                        data={ratingNames.map((name) => ({
                          name,
                          score: active.scores[name],
                          previous: previous?.scores[name],
                        }))}
                        outerRadius="70%"
                      >
                        <PolarGrid stroke="var(--border)" />
                        <PolarAngleAxis
                          dataKey="name"
                          tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
                        />
                        <PolarRadiusAxis domain={[0, 10]} tick={false} axisLine={false} />
                        <Radar
                          name="Current"
                          dataKey="score"
                          stroke="var(--chart-line)"
                          fill="var(--chart-line)"
                          fillOpacity={0.2}
                          isAnimationActive={false}
                        />
                        {previous && (
                          <Radar
                            name="Previous"
                            dataKey="previous"
                            stroke="#7b6abc"
                            fill="none"
                            strokeDasharray="4 4"
                            isAnimationActive={false}
                          />
                        )}
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                  {table && (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Skill</th>
                            <th>Current</th>
                            <th>Previous</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ratingNames.map((name) => (
                            <tr key={name}>
                              <td>{name}</td>
                              <td>{active.scores[name]}</td>
                              <td>{previous?.scores[name] ?? '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
                <Card title="Progress over time" subtitle="Mean coach rating across the ten skills">
                  <div className="chart-summary">
                    <strong>{average(active)}</strong>
                    <span>Selected assessment</span>
                  </div>
                  <div className="chart-area" role="img" aria-label="Coach ratings by evaluation date">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={evaluations.toReversed().map((item) => ({
                          date: formatDay(item.date, { month: 'short', day: 'numeric' }),
                          rating: average(item),
                        }))}
                        margin={{ right: 30, left: -15, bottom: 5 }}
                      >
                        <CartesianGrid vertical={false} stroke="var(--border)" />
                        <XAxis
                          dataKey="date"
                          fontSize={11}
                          tickLine={false}
                          stroke="var(--muted-foreground)"
                        />
                        <YAxis
                          domain={[1, 10]}
                          fontSize={11}
                          tickLine={false}
                          stroke="var(--muted-foreground)"
                        />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="rating"
                          stroke="var(--chart-line)"
                          strokeWidth={2.5}
                          isAnimationActive={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>
              <Card title="Coach feedback" subtitle={formatDay(active.date)}>
                <dl className="detail-list">
                  <div>
                    <dt>Feedback</dt>
                    <dd>{active.feedback || '—'}</dd>
                  </div>
                  <div>
                    <dt>Strengths</dt>
                    <dd>{active.strengths || '—'}</dd>
                  </div>
                  <div>
                    <dt>Areas for improvement</dt>
                    <dd>{active.improvements || '—'}</dd>
                  </div>
                </dl>
              </Card>
            </>
          ) : (
            <Card>
              <Empty title="No evaluations yet" description="Saved coach assessments will appear here." />
            </Card>
          )}
          <Card
            title="Development goals"
            actions={
              canEdit && (
                <Button variant="outline" size="sm" onClick={() => setDialog('goal')}>
                  <Plus size={15} /> Add goal
                </Button>
              )
            }
          >
            {goals.length ? (
              goals.map((goal) => (
                <div className="dashboard-list-row" key={goal.id}>
                  <span className="icon-tile tone-mint">
                    <Target size={18} />
                  </span>
                  <span>
                    <strong>{goal.target}</strong>
                    {goal.due && <small>Due {formatDay(goal.due)}</small>}
                  </span>
                  {canEdit && !goal.completed ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() =>
                        run(
                          {
                            type: 'goal.save',
                            id: goal.id,
                            value: {
                              playerId: goal.playerId,
                              target: goal.target,
                              due: goal.due,
                              completed: true,
                            },
                          },
                          'Goal completed',
                        )
                      }
                    >
                      <Check size={15} /> Complete
                    </Button>
                  ) : (
                    <Badge value={goal.completed ? 'Completed' : 'Open'} />
                  )}
                </div>
              ))
            ) : (
              <Empty title="No development goals yet" />
            )}
          </Card>
          {dialog === 'evaluation' && <EvalForm playerId={player.id} close={() => setDialog(null)} />}
          {dialog === 'goal' && <GoalForm playerId={player.id} close={() => setDialog(null)} />}
        </>
      ) : (
        <Card>
          <Empty title="No player profiles available" />
        </Card>
      )}
    </>
  );
}
