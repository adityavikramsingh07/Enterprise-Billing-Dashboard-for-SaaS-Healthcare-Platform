import { Box } from '@mui/material';
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js';
import { Bar } from 'react-chartjs-2';

import { formatMonth } from '../format';
import { useMoney } from '../settings';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

/** Money received in each month. */
export default function MonthlyChart({ months }: { months: { month: string; received: number }[] }) {
  const money = useMoney();
  const description = months.map((m) => `${formatMonth(m.month)}: ${money(m.received)}`).join(', ');
  return (
    <Box sx={{ height: 240, position: 'relative' }}>
      <Bar
        role="img"
        aria-label={`Money received per month. ${description}`}
        data={{
          labels: months.map((m) => formatMonth(m.month)),
          datasets: [{
            data: months.map((m) => m.received),
            backgroundColor: '#257de0',
            hoverBackgroundColor: '#1b64be',
            maxBarThickness: 24,
            borderRadius: { topLeft: 4, topRight: 4 },
          }],
        }}
        options={{
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            tooltip: { displayColors: false, callbacks: { label: (item) => money(Number(item.parsed.y)) } },
          },
          scales: {
            x: { grid: { display: false }, border: { color: '#d5d9e4' }, ticks: { color: '#5b6178' } },
            y: {
              beginAtZero: true,
              border: { display: false },
              grid: { color: '#eceef4' },
              ticks: { color: '#5b6178', maxTicksLimit: 5, callback: (value) => money(Number(value)).replace(/\.00$/, '') },
            },
          },
        }}
      />
    </Box>
  );
}
