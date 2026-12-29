<?php
/* Copyright (C) 2026 ArabyHost <support@arabyhost.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 */

/**
 * \file    arabicdocs/class/arabicwords.class.php
 * \ingroup arabicdocs
 * \brief   An amount of money written in standard Arabic words, as invoices and cheques want it
 */

/**
 * An amount in words: 4389.00 EGP is "فقط أربعة آلاف وثلاثمئة وتسعة وثمانون جنيهًا مصريًا لا غير".
 */
class ArabicWords
{
	/** Counting a masculine word, then a feminine one */
	const UNITS = array(
		array('', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'),
		array('', 'واحدة', 'اثنتان', 'ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثماني', 'تسع', 'عشر'),
	);
	const TENS = array('', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون');
	const HUNDREDS = array('', 'مئة', 'مئتان', 'ثلاثمئة', 'أربعمئة', 'خمسمئة', 'ستمئة', 'سبعمئة', 'ثمانمئة', 'تسعمئة');

	/** Five forms: one, two, three to ten, eleven to ninety-nine, after a whole hundred */
	const SCALES = array(
		array('', '', '', '', ''),
		array('ألف', 'ألفان', 'آلاف', 'ألفًا', 'ألف'),
		array('مليون', 'مليونان', 'ملايين', 'مليونًا', 'مليون'),
		array('مليار', 'ملياران', 'مليارات', 'مليارًا', 'مليار'),
		array('تريليون', 'تريليونان', 'تريليونات', 'تريليونًا', 'تريليون'),
	);

	const FILS = array('فلس', 'فلسان', 'فلوس', 'فلسًا', 'فلس');
	const CENTIME = array('سنتيم', 'سنتيمان', 'سنتيمات', 'سنتيمًا', 'سنتيم');
	const PIASTRE = array('قرش', 'قرشان', 'قروش', 'قرشًا', 'قرش');

	/** The unit, its fraction, how many fractions make one, and whether the fraction's word is feminine */
	const CURRENCIES = array(
		'EGP' => array(array('جنيه مصري', 'جنيهان مصريان', 'جنيهات مصرية', 'جنيهًا مصريًا', 'جنيه مصري'), self::PIASTRE, 100, 0),
		'SAR' => array(array('ريال سعودي', 'ريالان سعوديان', 'ريالات سعودية', 'ريالًا سعوديًا', 'ريال سعودي'), array('هللة', 'هللتان', 'هللات', 'هللة', 'هللة'), 100, 1),
		'AED' => array(array('درهم إماراتي', 'درهمان إماراتيان', 'دراهم إماراتية', 'درهمًا إماراتيًا', 'درهم إماراتي'), self::FILS, 100, 0),
		'KWD' => array(array('دينار كويتي', 'ديناران كويتيان', 'دنانير كويتية', 'دينارًا كويتيًا', 'دينار كويتي'), self::FILS, 1000, 0),
		'QAR' => array(array('ريال قطري', 'ريالان قطريان', 'ريالات قطرية', 'ريالًا قطريًا', 'ريال قطري'), array('درهم', 'درهمان', 'دراهم', 'درهمًا', 'درهم'), 100, 0),
		'BHD' => array(array('دينار بحريني', 'ديناران بحرينيان', 'دنانير بحرينية', 'دينارًا بحرينيًا', 'دينار بحريني'), self::FILS, 1000, 0),
		'OMR' => array(array('ريال عماني', 'ريالان عمانيان', 'ريالات عمانية', 'ريالًا عمانيًا', 'ريال عماني'), array('بيسة', 'بيستان', 'بيسات', 'بيسة', 'بيسة'), 1000, 1),
		'JOD' => array(array('دينار أردني', 'ديناران أردنيان', 'دنانير أردنية', 'دينارًا أردنيًا', 'دينار أردني'), self::FILS, 1000, 0),
		'IQD' => array(array('دينار عراقي', 'ديناران عراقيان', 'دنانير عراقية', 'دينارًا عراقيًا', 'دينار عراقي'), self::FILS, 1000, 0),
		'LYD' => array(array('دينار ليبي', 'ديناران ليبيان', 'دنانير ليبية', 'دينارًا ليبيًا', 'دينار ليبي'), array('درهم', 'درهمان', 'دراهم', 'درهمًا', 'درهم'), 1000, 0),
		'TND' => array(array('دينار تونسي', 'ديناران تونسيان', 'دنانير تونسية', 'دينارًا تونسيًا', 'دينار تونسي'), array('مليم', 'مليمان', 'مليمات', 'مليمًا', 'مليم'), 1000, 0),
		'DZD' => array(array('دينار جزائري', 'ديناران جزائريان', 'دنانير جزائرية', 'دينارًا جزائريًا', 'دينار جزائري'), self::CENTIME, 100, 0),
		'MAD' => array(array('درهم مغربي', 'درهمان مغربيان', 'دراهم مغربية', 'درهمًا مغربيًا', 'درهم مغربي'), self::CENTIME, 100, 0),
		'SDG' => array(array('جنيه سوداني', 'جنيهان سودانيان', 'جنيهات سودانية', 'جنيهًا سودانيًا', 'جنيه سوداني'), self::PIASTRE, 100, 0),
		'YER' => array(array('ريال يمني', 'ريالان يمنيان', 'ريالات يمنية', 'ريالًا يمنيًا', 'ريال يمني'), self::FILS, 100, 0),
		'SYP' => array(array('ليرة سورية', 'ليرتان سوريتان', 'ليرات سورية', 'ليرة سورية', 'ليرة سورية'), self::PIASTRE, 100, 0),
		'LBP' => array(array('ليرة لبنانية', 'ليرتان لبنانيتان', 'ليرات لبنانية', 'ليرة لبنانية', 'ليرة لبنانية'), self::PIASTRE, 100, 0),
		'USD' => array(array('دولار أمريكي', 'دولاران أمريكيان', 'دولارات أمريكية', 'دولارًا أمريكيًا', 'دولار أمريكي'), array('سنت', 'سنتان', 'سنتات', 'سنتًا', 'سنت'), 100, 0),
		'EUR' => array(array('يورو', 'يورو', 'يورو', 'يورو', 'يورو'), array('سنت', 'سنتان', 'سنتات', 'سنتًا', 'سنت'), 100, 0),
	);

	/** Currencies whose unit is a feminine word */
	const FEMININE = array('SYP', 'LBP');

	/**
	 * The currency's name, or an empty string for one that is not in the list.
	 *
	 * @param	string	$code	Such as EGP
	 * @return	string
	 */
	public static function currency($code)
	{
		return isset(self::CURRENCIES[$code]) ? self::CURRENCIES[$code][0][0] : '';
	}

	/**
	 * An amount in words, or an empty string for a currency that is not in the list.
	 *
	 * @param	float	$amount	The amount; its sign is left out
	 * @param	string	$code	Such as EGP
	 * @return	string
	 */
	public static function amount($amount, $code)
	{
		if (!isset(self::CURRENCIES[$code]) || abs((float) $amount) >= 1e13) {
			return '';
		}
		list($main, $small, $per, $feminine) = self::CURRENCIES[$code];
		$all = (int) round(abs((float) $amount) * $per);
		$whole = intdiv($all, $per);
		$part = $all % $per;
		$words = array();
		if ($whole || !$part) {
			$words[] = $whole ? self::count($whole, $main, in_array($code, self::FEMININE, true) ? 1 : 0) : 'صفر '.$main[0];
		}
		if ($part) {
			$words[] = self::count($part, $small, $feminine);
		}
		return 'فقط '.implode(' و', $words).' لا غير';
	}

	/**
	 * A whole number in words.
	 *
	 * @param	int		$n			From 0 up to 999 trillion
	 * @param	int		$feminine	1 when the thing counted is a feminine word
	 * @return	string
	 */
	public static function number($n, $feminine = 0)
	{
		if ($n == 0) {
			return 'صفر';
		}
		$parts = array();
		for ($power = 4; $power >= 0; $power--) {
			$chunk = intdiv($n, 1000 ** $power) % 1000;
			if (!$chunk) {
				continue;
			}
			if (!$power) {
				$parts[] = self::below($chunk, $feminine);
			} elseif ($chunk <= 2) {
				$parts[] = self::SCALES[$power][$chunk - 1];
			} else {
				$parts[] = self::joined(self::below($chunk, 0)).' '.self::SCALES[$power][self::form($chunk)];
			}
		}
		return implode(' و', $parts);
	}

	/**
	 * A number and the word it counts.
	 *
	 * @param	int			$n			The number
	 * @param	string[]	$forms		The word's five forms
	 * @param	int			$feminine	1 for a feminine word
	 * @return	string
	 */
	private static function count($n, $forms, $feminine)
	{
		if ($n == 1) {
			return $forms[0].($feminine ? ' واحدة' : ' واحد');
		}
		if ($n == 2) {
			return $forms[1];
		}
		// 101 and 102 go on counting: "one hundred and one pounds" has no form of its own in invoices, the singular is used
		return self::joined(self::number($n, $feminine)).' '.$forms[self::form($n)];
	}

	/**
	 * 1 to 999.
	 *
	 * @param	int		$n			The number
	 * @param	int		$feminine	1 when counting a feminine word
	 * @return	string
	 */
	private static function below($n, $feminine)
	{
		$rest = $n % 100;
		$parts = array();
		if ($n >= 100) {
			$parts[] = self::HUNDREDS[intdiv($n, 100)];
		}
		if ($rest > 10 && $rest < 20) {
			if ($rest == 11) {
				$parts[] = $feminine ? 'إحدى عشرة' : 'أحد عشر';
			} elseif ($rest == 12) {
				$parts[] = $feminine ? 'اثنتا عشرة' : 'اثنا عشر';
			} else {
				$parts[] = $feminine ? self::UNITS[1][$rest - 10].' عشرة' : self::UNITS[0][$rest - 10].' عشر';
			}
		} elseif ($rest && $rest <= 10) {
			$parts[] = self::UNITS[$feminine][$rest];
		} elseif ($rest) {
			$unit = $rest % 10;
			$word = self::UNITS[$feminine][$unit];
			if ($feminine && $unit == 1) {
				$word = 'إحدى';
			} elseif ($feminine && $unit == 8) {
				$word = 'ثمانٍ';
			}
			$parts[] = ($unit ? $word.' و' : '').self::TENS[intdiv($rest, 10)];
		}
		return implode(' و', $parts);
	}

	/**
	 * Which form of the counted word goes after a number, from three up.
	 *
	 * @param	int		$n	The number
	 * @return	int
	 */
	private static function form($n)
	{
		$rest = $n % 100;
		if ($rest >= 3 && $rest <= 10) {
			return 2;
		}
		return $rest >= 11 ? 3 : 4;
	}

	/**
	 * The end a number has right before the word it counts: مئتا ألف, ألفا جنيه, خمسة عشر ألف جنيه.
	 *
	 * @param	string	$words	The number in words
	 * @return	string
	 */
	private static function joined($words)
	{
		return preg_replace(array('/(مئت|ألف|مليون|مليار|تريليون)ان$/u', '/ًا$/u'), array('$1ا', ''), $words);
	}
}
