import java.nio.file.*; import java.time.*; import java.util.*;
public class Check {
  static String ask(boolean spring, String e, int n) throws Exception {
    StringBuilder b = new StringBuilder(); long from = Instant.parse("2026-12-27T07:00:00Z").getEpochSecond(); long end = Instant.parse("2066-12-31T23:59:59Z").getEpochSecond();
    if (spring) { var c = org.springframework.scheduling.support.CronExpression.parse(e); ZonedDateTime t = Instant.ofEpochSecond(from).atZone(ZoneOffset.UTC);
      for (int i = 0; i < n; i++) { t = c.next(t); if (t == null) break; if (i > 0) b.append(','); b.append(t.toEpochSecond()); } return b.toString(); }
    var c = new org.quartz.CronExpression(e); c.setTimeZone(TimeZone.getTimeZone("UTC")); Date d = new Date(from * 1000);
    for (int i = 0; i < n; i++) { d = c.getNextValidTimeAfter(d); if (d == null || d.getTime() / 1000 > end) break; if (i > 0) b.append(','); b.append(d.getTime() / 1000); }
    return b.toString();
  }
  public static void main(String[] a) throws Exception {
    boolean spring = a[0].equals("spring"); int hang = 0, same = 0, bothNo = 0, weAccept = 0, weRefuse = 0, times = 0, empty = 0; Map<String,Integer> kinds = new TreeMap<>(); List<String> shown = new ArrayList<>();
    for (String l : Files.readAllLines(Path.of(a[1]))) { String[] f = l.split("\t", -1); String e = f[0]; boolean ok = spring || f[1].equals("ok"); String mine = spring ? f[1] : f[2]; String real; String err = null;
      var box = new java.util.concurrent.FutureTask<String>(() -> ask(spring, e, 8)); var th = new Thread(box); th.setDaemon(true); th.start();
      try { real = box.get(4, java.util.concurrent.TimeUnit.SECONDS); } catch (java.util.concurrent.TimeoutException t) { hang++; if (hang < 9) shown.add("HANGS " + e); if (hang > 12) break; continue; } catch (Throwable t) { real = null; err = String.valueOf(t.getCause() == null ? t.getMessage() : t.getCause().getMessage()); }
      if (real == null) { if (ok) { weAccept++; if (weAccept < 25) shown.add("WE ACCEPT " + e + "  " + err + (spring ? "  from " + f[2] : "")); } else bothNo++; continue; }
      if (!ok) { weRefuse++; String[] p = e.split(" "); kinds.merge(f[1], 1, Integer::sum); if (weRefuse % 60 == 1 && weRefuse < 2400) shown.add("WE REFUSE " + e + "  (" + f[1] + ") real " + real.split(",")[0]); continue; }
      if (real.equals(mine)) { same++; if (real.isEmpty()) empty++; } else { times++; if (times < 40) shown.add("TIMES " + e + "\n     ours " + mine + "\n     real " + real); } }
    shown.forEach(System.out::println);
    System.out.println("same " + same + " (never fires: " + empty + ") | both refuse " + bothNo + " | we accept only " + weAccept + " | we refuse only " + weRefuse + " " + kinds + " | other times " + times + " | hangs " + hang); System.exit(0);
  }
}
