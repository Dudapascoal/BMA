export default function PendingTableRows({ columns, rows = 5 }) {
  return Array.from({ length: rows }, (_, rowIndex) => (
    <tr key={'pending-' + rowIndex} aria-hidden="true">
      {Array.from({ length: columns }, (_, columnIndex) => (
        <td key={columnIndex}><span className="pending-table-cell" /></td>
      ))}
    </tr>
  ));
}
