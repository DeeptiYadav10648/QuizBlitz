export default function RoundResponses({ round }) {
  if (!round?.players.length) return null;

  const answered = round.players.filter(player => player.submitted).length;
  return (
    <details className="arena-glass rounded-2xl">
      <summary className="cursor-pointer rounded-2xl px-5 py-4 font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300">
        Student answers · Question {round.questionIndex + 1} ({answered}/{round.players.length})
      </summary>
      <div className="max-h-80 overflow-auto px-5 pb-4">
        <table className="w-full text-left text-sm text-slate-100">
          <thead className="border-b border-white/20 text-violet-200">
            <tr>
              <th scope="col" className="py-2 pr-4">Student</th>
              <th scope="col" className="py-2 pr-4">Answer</th>
              <th scope="col" className="py-2">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {round.players.map(player => (
              <tr key={player.playerId}>
                <th scope="row" className="py-3 pr-4 font-semibold">{player.nickname}</th>
                <td className="break-words py-3 pr-4">
                  {player.submitted ? player.text ?? player.choices.join(', ') : 'No answer'}
                </td>
                <td className="py-3">
                  {player.correct === true ? 'Correct' : player.correct === false ? 'Incorrect' :
                    player.submitted ? 'Recorded' : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
