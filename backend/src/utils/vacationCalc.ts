import { isWeekend, eachDayOfInterval, parseISO, differenceInDays } from 'date-fns'

export function calcWorkingDays(
  start: Date,
  end: Date,
  holidays: Date[] = []
): number {
  const days = eachDayOfInterval({ start, end })
  const holidayStrings = holidays.map(h => h.toISOString().split('T')[0])

  return days.filter(day => {
    if (isWeekend(day)) return false
    const dayStr = day.toISOString().split('T')[0]
    if (holidayStrings.includes(dayStr)) return false
    return true
  }).length
}

export function calcCalendarDays(start: Date, end: Date): number {
  return differenceInDays(end, start) + 1
}
