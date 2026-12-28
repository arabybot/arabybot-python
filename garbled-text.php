<?php

/** Show garbled text (PÅ™Ã­liÅ¡, Ø§Ù„Ø³Ù„Ø§Ù…, РџСЂРёРІРµС‚) as it was meant and prepare the SQL which repairs it
* @link https://arabyhost.com/en/guides/adminer-garbled-text/
* @author ArabyHost, https://arabyhost.com/en/
* @license https://www.apache.org/licenses/LICENSE-2.0 Apache License, Version 2.0
* @license https://www.gnu.org/licenses/gpl-2.0.html GNU General Public License, version 2 (one or other)
*/
class AdminerGarbledText extends Adminer\Plugin {
	static $optional = true;

	/** @var string */ private $charset;
	/** @var array */ private $cache = array();
	/** @var array */ private $rows = array(); // [column => [[stored, fixed, steps, unique values]]]
	private $fragile = '~[\x00-\x1F\x7F]|\xC2\xA0|\xE2\x80[\xA8\xA9]~';

	/**
	* @param string $charset encoding of texts from before UTF-8 which were read as Latin 1, e.g. 'windows-1256' to read ÇáÓáÇã as السلام; empty string to leave such texts alone
	*/
	function __construct($charset = '') {
		$this->charset = strtolower($charset);
	}

	function head($dark = null) {
		if (isset($_GET["select"]) || isset($_GET["edit"])) {
			echo "<style>.garbled { text-decoration: underline dotted; text-underline-offset: .25em; }</style>\n";
		}
	}

	function rowDescriptions($rows, $foreignKeys) {
		// expressions and functions are not columns of the table
		$fields = ($_GET["columns"] ? array() : Adminer\fields($_GET["select"]));
		$indexes = Adminer\indexes($_GET["select"]);
		foreach ($rows as $row) {
			$unique = Adminer\unique_array($row, $indexes);
			foreach ($row as $key => $val) {
				$fixed = (isset($fields[$key]) && is_string($val) && !Adminer\is_blob($fields[$key]) ? $this->read($val) : null);
				if ($fixed) {
					$this->rows[$key][] = array($val, $fixed[0], $fixed[1], $unique);
				}
			}
		}
	}

	function selectVal(&$val, $link, $field, $original) {
		if (isset($_GET["select"]) && is_string($original) && !Adminer\is_blob($field)) {
			$fixed = $this->read($original);
			if ($fixed) {
				$html = (strpos($val, "<i>…</i>") !== false
					? Adminer\shorten_utf8($fixed[0], max(0, +Adminer\adminer()->selectLengthProcess()))
					: Adminer\h($fixed[0])
				);
				$val = "<span class='garbled' dir='auto' title='" . Adminer\h($this->lang('Stored as: %s', $this->cut($original))) . "'>$html</span>";
			}
		}
	}

	function editHint($table, $field, $value) {
		$fixed = (is_string($value) && !Adminer\is_blob($field) ? $this->read($value) : null);
		if ($fixed) {
			return "<p>" . $this->lang('Garbled text, it reads:') . " <span class='garbled' dir='auto'>" . Adminer\h($fixed[0]) . "</span>";
		}
	}

	function selectEmailPrint($emailFields, $columns) {
		if (!$this->rows || !Adminer\support("sql")) {
			return;
		}
		$fields = Adminer\fields($_GET["select"]);
		Adminer\print_fieldset("garbled", $this->lang('Garbled text'));
		foreach ($this->rows as $key => $rows) {
			$field = $fields[$key];
			echo "<p><b>" . Adminer\h($key) . "</b> (" . $this->lang('%d value(s) on this page', count($rows)) . "):";
			if (Adminer\JUSH == "sql" && $field["collation"] != "" && !preg_match('~^utf8~', $field["collation"])) {
				// the column would store question marks
				echo " <a href='https://arabyhost.com/en/guides/repair-garbled-text-mariadb/'>" . $this->lang('The column is not in UTF-8. Correct its character set, not the rows.') . "</a>\n";
				continue;
			}
			$queries = $this->columnQueries($key, $rows);
			if ($queries) {
				echo " " . $this->link($queries[0], $this->lang('Show the rows to repair'));
				echo ", " . $this->link($queries[1], $this->lang('Prepare the repair'));
			} else {
				$query = $this->rowQueries($key, $rows);
				if ($query != "") {
					echo " " . $this->link($query, $this->lang('Prepare the repair of this page'));
				}
			}
			echo "\n";
		}
		echo "</div></fieldset>\n";
	}

	/** Get link to SQL command with a filled query, nothing is executed before the user confirms it
	* @param string $query
	* @param string $label
	* @return string HTML
	*/
	private function link($query, $label) {
		return (strlen(urlencode($query)) < 6000
			? "<a href='" . Adminer\h(Adminer\ME . "sql=" . urlencode($query)) . "'>$label</a>"
			: "$label, " . $this->lang('copy it to') . " <a href='" . Adminer\h(Adminer\ME . "sql=") . "'>" . $this->lang('SQL command') . "</a>:<br><textarea rows='5' cols='60' readonly>" . Adminer\h($query) . "</textarea>"
		);
	}

	/** Get queries for the whole column, a row matches only if garbling the repaired text again gives exactly what is stored
	* @param string $key
	* @param array $rows
	* @return array array($select, $update) or empty array if the database can't undo it by itself
	*/
	private function columnQueries($key, array $rows) {
		$steps = array();
		foreach ($rows as $row) {
			$step = $row[2][0];
			if (Adminer\JUSH != "sql" || $step[1] != 'windows-1252' || ($step[0] != 'utf-8' && !$this->mysqlCharset($step[0]))) {
				return array();
			}
			$steps[$step[0]] = $step[0];
		}
		if (count($steps) != 1) { // one layer at a time, the other rows are offered after the first repair
			return array();
		}
		$from = ($steps['utf-8'] ? "utf8mb4" : $this->mysqlCharset(reset($steps)));
		$table = Adminer\table($_GET["select"]);
		$column = Adminer\idf_escape($key);
		$fixed = "CONVERT(CAST(CONVERT($column USING latin1) AS BINARY) USING $from)";
		$again = "CONVERT(CONVERT(CAST(CONVERT(\n\t\t$fixed\n\tUSING $from) AS BINARY) USING latin1) USING utf8mb4)";
		$where = "CAST($again AS BINARY) = CAST(CONVERT($column USING utf8mb4) AS BINARY)"
			. ($from == "utf8mb4"
				? "\n\tAND CHAR_LENGTH($fixed) < CHAR_LENGTH($column)"
				: "\n\tAND LENGTH($column) > CHAR_LENGTH($column) AND CHAR_LENGTH($column) > 1 AND $column NOT REGEXP '[A-Za-z]'"
			)
			. "\n\tAND $column NOT LIKE '%s:%:\"%'" // the lengths inside serialized PHP would not match
		;
		return array(
			"SELECT $column, $fixed AS fixed\nFROM $table\nWHERE $where\nLIMIT 100;",
			"-- " . $this->lang('Back up the table first.') . "\nSET SESSION sql_mode = '';\nUPDATE $table\nSET $column = $fixed\nWHERE $where;",
		);
	}

	/** Get one UPDATE for each displayed row
	* @param string $key
	* @param array $rows
	* @return string
	*/
	private function rowQueries($key, array $rows) {
		$return = "";
		$column = Adminer\idf_escape($key);
		foreach ($rows as $row) {
			list($stored, $fixed, , $unique) = $row;
			if ($unique && !preg_match('~s:\d+:"~', $stored) && strpos($fixed, "\xEF\xBF\xBD") === false) {
				$where = array();
				foreach ($unique + array($key => $stored) as $name => $val) {
					$where[] = Adminer\idf_escape($name) . " = " . $this->quote($val);
				}
				$return .= ($this->quote($fixed) != Adminer\q($fixed) ? "-- " . $this->cut(preg_replace($this->fragile, ' ', $fixed)) . "\n" : "")
					. "UPDATE " . Adminer\table($_GET["select"]) . " SET $column = " . $this->quote($fixed) . " WHERE " . implode(" AND ", $where) . ";\n";
			}
		}
		return ($return != "" ? "-- " . $this->lang('Back up the table first.') . "\n$return" : "");
	}

	/** Quote a value, in hexadecimal if the query editor would change it (it turns non-breaking spaces to spaces and line breaks to CRLF)
	* @param string $text
	* @return string
	*/
	private function quote($text) {
		$prefixes = array('sql' => "_utf8mb4 X'", 'pgsql' => "convert_from('\\x", 'sqlite' => "CAST(X'");
		$suffixes = array('sql' => "'", 'pgsql' => "', 'UTF8')", 'sqlite' => "' AS TEXT)");
		return (isset($prefixes[Adminer\JUSH]) && preg_match($this->fragile, $text)
			? $prefixes[Adminer\JUSH] . bin2hex($text) . $suffixes[Adminer\JUSH]
			: Adminer\q($text)
		);
	}

	/** @return string empty string if MySQL doesn't know the encoding under the same table */
	private function mysqlCharset($charset) {
		$charsets = array('windows-1256' => 'cp1256', 'windows-1251' => 'cp1251', 'koi8-r' => 'koi8r');
		return (isset($charsets[$charset]) ? $charsets[$charset] : "");
	}

	/** @return string */
	private function cut($text) {
		return (preg_match('~^.{200}~su', $text, $match) ? "$match[0]…" : $text);
	}

	/** Read a garbled text
	* @param string $text
	* @return array array($fixed, array(array($written, $read))) with the outer damage first, null if there is nothing to repair
	*/
	function read($text) {
		if (!preg_match('~[\x80-\xFF]~', $text) || strlen($text) > 1e5 || !preg_match('~~u', $text)) {
			return null;
		}
		$key = md5($text);
		if (!array_key_exists($key, $this->cache)) {
			$fixed = $text;
			$steps = array();
			while (count($steps) < 4 && ($step = $this->undo($fixed))) {
				$fixed = $step[0];
				$steps[] = array($step[1], $step[2]);
			}
			$this->cache[$key] = ($steps ? array($fixed, $steps) : null);
		}
		return $this->cache[$key];
	}

	/** Undo one damage
	* @param string $text
	* @return array array($fixed, $written, $read) or null
	*/
	private function undo($text) {
		$best = null;
		$max = 0;
		foreach (array('windows-1252', 'windows-1250', 'windows-1251', 'windows-1256', 'windows-1253', 'windows-1254', 'windows-1255') as $charset) {
			$return = $this->undoUtf8($text, $charset);
			if ($return && $return[1] > $max) {
				$best = array($return[0], 'utf-8', $charset);
				$max = $return[1];
			}
		}
		if (!$best && $this->charset != "") {
			$fixed = $this->undoCharset($text);
			if ($fixed !== null) {
				return array($fixed, $this->charset, 'windows-1252');
			}
		}
		return $best;
	}

	/** Undo reading UTF-8 in a one-byte encoding
	* @param string $text
	* @param string $charset
	* @return array array($fixed, $used) or null, $used is the number of garbled characters
	*/
	private function undoUtf8($text, $charset) {
		$bytes = $this->bytes($charset);
		$parts = preg_split('~([^\x00-\x7F]+)~u', $text, -1, PREG_SPLIT_DELIM_CAPTURE);
		$used = 0;
		$other = 0; // characters which are not a result of this damage
		$sure = false; // two garbled characters next to each other are not a coincidence
		$maybe = array(); // parts with a single garbled character
		for ($i = 1; $i < count($parts); $i += 2) {
			$chars = preg_split('~~u', $parts[$i], -1, PREG_SPLIT_NO_EMPTY);
			$fixed = "";
			foreach ($chars as $char) {
				if (!isset($bytes[$char])) {
					$fixed = "\xFF"; // invalid
					break;
				}
				$fixed .= $bytes[$char];
			}
			if ($i == count($parts) - 2 && $parts[$i + 1] == "") { // the column was too short for the last character
				$fixed = preg_replace('~(?<=[\x80-\xBF])([\xC2-\xDF]|[\xE0-\xEF][\x80-\xBF]?|[\xF0-\xF4][\x80-\xBF]{0,2})$~', "\xEF\xBF\xBD", $fixed);
			}
			if (!preg_match('~~u', $fixed) || preg_match('~^.{1,2}\x{FFFD}$~u', $fixed)) {
				$other += count($chars);
			} elseif (preg_match('~^.$~u', $fixed)) {
				$maybe[$i] = array($fixed, count($chars));
			} else {
				$sure = true;
				$parts[$i] = $fixed;
				$used += count($chars);
			}
		}
		// alone, only the characters common in the languages of the encoding: é, Š, –, ’, €, not É» which would be ɻ
		$common = array(
			'windows-1252' => '\x{A0}-\x{24F}\x{1EA0}-\x{1EF9}\x{2010}-\x{203A}\x{20AC}\x{2122}',
			'windows-1254' => 'ğışĞİŞçöüÇÖÜâîÂÎ',
			'windows-1250' => 'áäąăâčćçďđéěęëíîľĺłňńóôöőŕřšśșşťțţúůűüýžźżßÁÄĄĂÂČĆÇĎĐÉĚĘËÍÎĽŁŇŃÓÔÖŐŔŘŠŚȘŞŤȚŢÚŮŰÜÝŽŹŻ„“”‚‘’–—…€§°«»',
		);
		$alone = !$other && isset($common[$charset]);
		foreach ($maybe as $i => $part) {
			$alone = $alone && preg_match("~[$common[$charset]]~u", $part[0])
				&& !(preg_match('~[A-Z]{2}$~', $parts[$i - 1]) && preg_match('~\p{Ll}~u', $part[0])) // CAFFÈ™ is not CAFFș
			;
		}
		foreach ($maybe as $i => $part) {
			if ($sure || $alone) {
				$parts[$i] = $part[0];
				$used += $part[1];
			} else {
				$other += $part[1];
			}
		}
		return ($used > $other ? array(implode("", $parts), $used) : null);
	}

	/** Undo reading a one-byte encoding as Latin 1
	* @param string $text
	* @return string null if the text doesn't look like that
	*/
	private function undoCharset($text) {
		$latin = $this->bytes('windows-1252');
		$chars = array_flip($this->bytes($this->charset));
		$parts = preg_split('~([^\x00-\x7F]+)~u', $text, -1, PREG_SPLIT_DELIM_CAPTURE);
		for ($i = 1; $i < count($parts); $i += 2) {
			$fixed = "";
			foreach (preg_split('~~u', $parts[$i], -1, PREG_SPLIT_NO_EMPTY) as $char) {
				if (!isset($latin[$char]) || !isset($chars[$latin[$char]])) {
					return null;
				}
				$fixed .= $chars[$latin[$char]];
			}
			$parts[$i] = $fixed;
		}
		$return = implode("", $parts);
		// French has such letters too but always next to the plain ones
		preg_match_all('~[A-Za-z\x{80}-\x{FFFF}]{2,}~u', $text, $words);
		$words = preg_grep('~[^\x00-\x7F]~', $words[0]);
		$whole = preg_grep('~[A-Za-z]~', $words, PREG_GREP_INVERT);
		$letters = preg_match_all('~[\p{Arabic}\p{Cyrillic}\p{Greek}\p{Hebrew}\p{Thai}]~u', $return, $match);
		return (count(array_unique($match[0])) > 1 && $whole && count($whole) * 2 >= count($words) && $letters * 2 > preg_match_all('~[^\x00-\x7F]~u', $return) ? $return : null);
	}

	/** Get bytes 80 to FF of a one-byte encoding
	* @param string $charset
	* @return string[] [UTF-8 character => byte]
	*/
	private function bytes($charset) {
		static $return = array();
		if (!isset($return[$charset])) {
			$return[$charset] = array();
			for ($i = 128; $i < 256; $i++) {
				$char = (function_exists('iconv') ? @iconv($charset, 'UTF-8', chr($i)) : ""); // @ - unassigned bytes
				if ($char == "" || $char == "\xEF\xBF\xBD") {
					$char = chr(0xC0 | $i >> 6) . chr(0x80 | $i & 63); // browsers and MySQL keep unassigned bytes as control characters
				}
				$return[$charset][$char] = chr($i);
			}
		}
		return $return[$charset];
	}

	protected $translations = array(
		'en' => array(
			'%d value(s) on this page' => array('%d value on this page', '%d values on this page'),
		),
		'ar' => array(
			'' => 'يعرض النص الذي تحول إلى رموز كما كان، ويجهز أمر SQL الذي يصلحه', // Claude Opus 5.6
			'Stored as: %s' => 'المخزن: %s', // Claude Opus 5.6
			'Garbled text, it reads:' => 'النص تحول إلى رموز، وأصله:', // Claude Opus 5.6
			'Garbled text' => 'نص تحول إلى رموز', // Claude Opus 5.6
			'%d value(s) on this page' => 'عدد القيم في هذه الصفحة: %d', // Claude Opus 5.6
			'The column is not in UTF-8. Correct its character set, not the rows.' => 'ترميز العمود ليس UTF-8. صحح ترميزه ولا تغير الصفوف.', // Claude Opus 5.6
			'Show the rows to repair' => 'اعرض الصفوف التي تحتاج إلى إصلاح', // Claude Opus 5.6
			'Prepare the repair' => 'جهز أمر الإصلاح', // Claude Opus 5.6
			'Prepare the repair of this page' => 'جهز إصلاح هذه الصفحة', // Claude Opus 5.6
			'Back up the table first.' => 'خذ نسخة احتياطية من الجدول أولا.', // Claude Opus 5.6
			'copy it to' => 'انسخه إلى', // Claude Opus 5.6
			'SQL command' => 'استعلام SQL',
		),
		'cs' => array(
			'' => 'Zobrazí rozsypaný čaj tak, jak byl myšlen, a připraví SQL pro jeho opravu', // Claude Opus 5.6
			'Stored as: %s' => 'Uloženo jako: %s', // Claude Opus 5.6
			'Garbled text, it reads:' => 'Rozsypaný čaj, správně:', // Claude Opus 5.6
			'Garbled text' => 'Rozsypaný čaj', // Claude Opus 5.6
			'%d value(s) on this page' => array('%d hodnota na této stránce', '%d hodnoty na této stránce', '%d hodnot na této stránce'), // Claude Opus 5.6
			'The column is not in UTF-8. Correct its character set, not the rows.' => 'Sloupec není v UTF-8. Opravte jeho znakovou sadu, ne řádky.', // Claude Opus 5.6
			'Show the rows to repair' => 'Zobrazit řádky k opravě', // Claude Opus 5.6
			'Prepare the repair' => 'Připravit opravu', // Claude Opus 5.6
			'Prepare the repair of this page' => 'Připravit opravu této stránky', // Claude Opus 5.6
			'Back up the table first.' => 'Nejdříve zálohujte tabulku.', // Claude Opus 5.6
			'copy it to' => 'zkopírujte ji na stránku', // Claude Opus 5.6
			'SQL command' => 'SQL příkaz',
		),
		'fr' => array(
			'' => 'Affiche le texte illisible tel qu\'il était et prépare le SQL qui le répare', // Claude Opus 5.6
			'Stored as: %s' => 'Enregistré : %s', // Claude Opus 5.6
			'Garbled text, it reads:' => 'Texte illisible, il faut lire :', // Claude Opus 5.6
			'Garbled text' => 'Texte illisible', // Claude Opus 5.6
			'%d value(s) on this page' => array('%d valeur sur cette page', '%d valeurs sur cette page'), // Claude Opus 5.6
			'The column is not in UTF-8. Correct its character set, not the rows.' => 'La colonne n\'est pas en UTF-8. Corrigez son jeu de caractères, pas les lignes.', // Claude Opus 5.6
			'Show the rows to repair' => 'Afficher les lignes à réparer', // Claude Opus 5.6
			'Prepare the repair' => 'Préparer la réparation', // Claude Opus 5.6
			'Prepare the repair of this page' => 'Préparer la réparation de cette page', // Claude Opus 5.6
			'Back up the table first.' => 'Sauvegardez d\'abord la table.', // Claude Opus 5.6
			'copy it to' => 'à copier dans', // Claude Opus 5.6
			'SQL command' => 'Requête SQL',
		),
	);
}
