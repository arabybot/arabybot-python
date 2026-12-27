import java.util.*; import java.time.*;
public class Months { public static void main(String[] a) throws Exception { for (String e : "0 0 9 L * ?|0 0 9 LW * ?|0 0 9 15W * ?|0 0 9,17 15W * ?|0 0 9,17 LW * ?|0 0 9,17 L * ?|0 0/30 9 LW * ?|0 0 9 L-3 * ?|0 0 9 1W * ?|0 0 9 31 * ?|0 0 9 31W * ?|0 0 9 ? * 6L|0 0 9,17 ? * 6#3".split("\\|")) {
  var c = new org.quartz.CronExpression(e); c.setTimeZone(TimeZone.getTimeZone("UTC")); StringBuilder b = new StringBuilder(); Date d = Date.from(Instant.parse("2026-12-27T10:00:00Z"));
  for (int i = 0; i < 12; i++) { d = c.getNextValidTimeAfter(d); if (d == null) break; b.append(d.toInstant().toString(), 2, 13).append(' '); } System.out.println(String.format("%-20s %s", e, b)); } } }
