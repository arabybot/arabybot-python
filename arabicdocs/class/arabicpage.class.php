<?php
/* Copyright (C) 2026 ArabyHost <support@arabyhost.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 */

/**
 * \file    arabicdocs/class/arabicpage.class.php
 * \ingroup arabicdocs
 * \brief   A PDF page seen in a mirror, so a document drawn for left-to-right readers comes out right to left
 */

/**
 * Stands in front of the PDF object while a stock template draws. What the template puts so many millimetres from the
 * left edge lands so many millimetres from the right one, and Arabic text is written as a right-to-left paragraph.
 * Everything else goes to the PDF object as it is.
 */
class ArabicPage
{
	/** @var TCPDF The page behind the mirror */
	private $pdf;

	/** @var float Where the template thinks the pen is */
	private $x = 0;

	/**
	 * @param	TCPDF	$pdf	The document being drawn
	 */
	public function __construct($pdf)
	{
		$this->pdf = $pdf;
		$this->x = $pdf->GetX();
	}

	/**
	 * The document itself.
	 *
	 * @return	TCPDF
	 */
	public function page()
	{
		return $this->pdf;
	}

	/**
	 * Whether a text has Arabic letters in it.
	 *
	 * @param	mixed	$text	The text, as it is or as HTML
	 * @return	bool
	 */
	public static function isArabic($text)
	{
		$text = (string) $text;
		if (strpos($text, '&') !== false) {
			$text = html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8');
		}
		return (bool) preg_match('/[\x{0620}-\x{064A}\x{0671}-\x{06D3}\x{FB50}-\x{FDFF}\x{FE70}-\x{FEFC}]/u', $text);
	}

	/**
	 * Whether a text is only a figure, which stays aligned the way the template asked so that decimals line up.
	 *
	 * @param	mixed	$text	The text
	 * @return	bool
	 */
	private static function isFigure($text)
	{
		return !preg_match('/\pL/u', html_entity_decode(strip_tags((string) $text), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
	}

	/**
	 * E-mail addresses, web addresses, model numbers and spaced phone numbers inside Arabic text. TCPDF turns the parts
	 * of "info@example.com" around, so each of these goes in with an explicit left-to-right mark.
	 *
	 * @param	string	$text	The text
	 * @param	bool	$html	Whether it is HTML, whose tags are left alone
	 * @return	string
	 */
	public static function keepLatin($text, $html = false)
	{
		$run = '\\+?\\d{2,4}(?: \\d{2,5}){1,4}(?!\\d|[.,]\\d|%)|[A-Za-z0-9+](?:[A-Za-z0-9._@\/:+?=#~-]*[A-Za-z0-9\/])?';
		return preg_replace_callback('/'.($html ? '<[^>]*>|&[^;\s]+;|' : '').$run.'/u', function ($found) {
			$part = $found[0];
			if (strpos($part, ' ') !== false && strlen(preg_replace('/\\D/', '', $part)) < 7) {
				return $part;
			}
			if ($part[0] === '<' || $part[0] === '&' || !preg_match('/[A-Za-z].*[._@\/:+?=#~-]|[._@\/:+?=#~-].*[A-Za-z]|\d \d/', $part)) {
				return $part;
			}
			return "\u{202D}".$part."\u{202C}";
		}, (string) $text);
	}

	/**
	 * Break Arabic text into lines that fit. TCPDF measures the letters before it joins them, and joined ones can be wider.
	 *
	 * @param	string	$text	The text
	 * @param	float	$room	Width to fit in
	 * @return	string
	 */
	private function wrap($text, $room)
	{
		$lines = array();
		foreach (explode("\n", (string) $text) as $paragraph) {
			if ($this->pdf->GetStringWidth($paragraph) <= $room) {
				$lines[] = $paragraph;
				continue;
			}
			$line = '';
			foreach (explode(' ', $paragraph) as $word) {
				$longer = $line === '' ? $word : $line.' '.$word;
				if ($line !== '' && $this->widest($longer) > $room) {
					$lines[] = $line;
					$longer = $word;
				}
				$line = $longer;
			}
			$lines[] = $line;
		}
		return implode("\n", $lines);
	}

	/**
	 * A line's width as it is drawn or as TCPDF counts it when it looks for a place to break, whichever is more.
	 *
	 * @param	string	$text	The line
	 * @return	float
	 */
	private function widest($text)
	{
		$letters = 0;
		foreach (mb_str_split($text, 1, 'UTF-8') as $letter) {
			$letters += $this->pdf->GetCharWidth(mb_ord($letter, 'UTF-8'));
		}
		return max($letters, $this->pdf->GetStringWidth($text)) + 0.2;
	}

	/**
	 * Every call that has nothing to mirror.
	 *
	 * @param	string	$name	Method
	 * @param	array<int,mixed>	$arguments	Its arguments
	 * @return	mixed
	 */
	public function __call($name, $arguments)
	{
		$answer = $this->pdf->$name(...$arguments);
		if ($answer instanceof TCPDF) {
			// Rolling a transaction back hands a document over: keep the mirror in front of it
			$this->pdf = $answer;
			return $this;
		}
		return $answer;
	}

	/**
	 * @param	string	$name	Property
	 * @return	mixed
	 */
	public function __get($name)
	{
		return $this->pdf->$name;
	}

	/**
	 * @param	string	$name	Property
	 * @param	mixed	$value	Value
	 * @return	void
	 */
	public function __set($name, $value)
	{
		$this->pdf->$name = $value;
	}

	/**
	 * @param	string	$name	Property
	 * @return	bool
	 */
	public function __isset($name)
	{
		return isset($this->pdf->$name);
	}

	/**
	 * @param	float	$x	From the left edge, as the template sees it
	 * @param	float	$y	From the top
	 * @return	void
	 */
	public function SetXY($x, $y)
	{
		$this->x = $x;
		$this->pdf->SetXY($x, $y);
	}

	/**
	 * @param	float	$x	From the left edge, as the template sees it
	 * @return	void
	 */
	public function SetX($x)
	{
		$this->x = $x;
		$this->pdf->SetX($x);
	}

	/**
	 * @param	float	$y			From the top
	 * @param	bool	$resetx		Go back to the margin
	 * @return	void
	 */
	public function SetY($y, $resetx = true)
	{
		$this->pdf->SetY($y, $resetx);
		if ($resetx) {
			$this->x = $this->pdf->GetX();
		}
	}

	/**
	 * @return	float
	 */
	public function GetX()
	{
		return $this->x;
	}

	/**
	 * A box of text.
	 *
	 * @param	float		$w			Width, 0 for up to the margin
	 * @param	float		$h			Smallest height
	 * @param	string		$txt		The text
	 * @param	mixed		$border		As TCPDF wants it
	 * @param	string		$align		As the template asked
	 * @param	bool|int	$fill		Paint behind the text
	 * @param	int			$ln			Where the pen goes afterwards
	 * @param	float|null	$x			From the left edge, as the template sees it
	 * @param	float|null	$y			From the top
	 * @param	mixed		...$rest	Everything after that
	 * @return	int						How many lines it took
	 */
	public function MultiCell($w, $h, $txt, $border = 0, $align = 'J', $fill = false, $ln = 1, $x = null, $y = null, ...$rest)
	{
		$from = ($x === null || $x === '') ? $this->x : $x;
		$wide = $this->pdf->getPageWidth();
		$margins = $this->pdf->getMargins();
		if ($w <= 0) {
			$w = $wide - $margins['right'] - $from;
		}
		$html = !empty($rest[2]);
		$figure = self::isFigure($txt);
		$arabic = !$figure && self::isArabic($txt);
		// Figures stay on the side the template asked for, so that their decimals line up
		$side = $figure && $align === 'R' ? 'R' : strtr((string) $align, array('L' => 'R', 'R' => 'L'));
		$pads = $this->pdf->getCellPaddings();
		$this->pdf->setCellPaddings($pads['R'], $pads['T'], $pads['L'], $pads['B']);
		if ($arabic) {
			$txt = self::keepLatin($txt, $html);
			$txt = $html ? '<span dir="rtl">'.$txt.'</span>' : $this->wrap($txt, $w - $pads['L'] - $pads['R']);
			if (!$html) {
				$this->pdf->setTempRTL('R');
			}
		}
		$lines = $this->pdf->MultiCell($w, $h, $txt, $border, $side, $fill, $ln, $wide - $from - $w, ($y === null || $y === '') ? $this->pdf->GetY() : $y, ...$rest);
		$this->pdf->setTempRTL(false);
		$this->pdf->setCellPaddings($pads['L'], $pads['T'], $pads['R'], $pads['B']);
		$this->x = $ln == 0 ? $from + $w : ($ln == 1 ? $margins['left'] : $from);
		$this->pdf->SetX($this->x);
		return $lines;
	}

	/**
	 * A box of HTML.
	 *
	 * @param	float		$w				Width, 0 for up to the margin
	 * @param	float		$h				Smallest height
	 * @param	float|null	$x				From the left edge, as the template sees it
	 * @param	float|null	$y				From the top
	 * @param	string		$html			The text
	 * @param	mixed		$border			As TCPDF wants it
	 * @param	int			$ln				Where the pen goes afterwards
	 * @param	bool|int	$fill			Paint behind the text
	 * @param	bool		$reseth			Reset the height of the last cell
	 * @param	string		$align			As the template asked
	 * @param	bool		$autopadding	Leave room for the border
	 * @return	int							How many lines it took
	 */
	public function writeHTMLCell($w, $h, $x, $y, $html = '', $border = 0, $ln = 0, $fill = false, $reseth = true, $align = '', $autopadding = true)
	{
		return $this->MultiCell($w, $h, $html, $border, $align === '' ? 'L' : $align, $fill, $ln, $x, $y, $reseth, 0, true, $autopadding, 0, 'T', false);
	}

	/**
	 * One line of text.
	 *
	 * @param	float		$w			Width, 0 for up to the margin
	 * @param	float		$h			Height
	 * @param	string		$txt		The text
	 * @param	mixed		$border		As TCPDF wants it
	 * @param	int			$ln			Where the pen goes afterwards
	 * @param	string		$align		As the template asked
	 * @param	mixed		...$rest	Everything after that
	 * @return	void
	 */
	public function Cell($w, $h = 0, $txt = '', $border = 0, $ln = 0, $align = '', ...$rest)
	{
		$from = $this->x;
		$wide = $this->pdf->getPageWidth();
		$margins = $this->pdf->getMargins();
		if ($w <= 0) {
			$w = $wide - $margins['right'] - $from;
		}
		$side = strtr($align === '' ? 'L' : (string) $align, array('L' => 'R', 'R' => 'L'));
		$this->pdf->SetX($wide - $from - $w);
		$this->pdf->Cell($w, $h, $txt, $border, $ln, $side, ...$rest);
		$this->x = $ln == 0 ? $from + $w : ($ln == 1 ? $margins['left'] : $from);
		$this->pdf->SetX($this->x);
	}

	/**
	 * A line. The templates write it with a small first letter; PHP takes both for one name.
	 *
	 * @param	float	$x1			Start, from the left edge as the template sees it
	 * @param	float	$y1			Start, from the top
	 * @param	float	$x2			End, from the left edge as the template sees it
	 * @param	float	$y2			End, from the top
	 * @param	mixed	...$rest	Its style
	 * @return	void
	 */
	public function Line($x1, $y1, $x2, $y2, ...$rest)
	{
		$wide = $this->pdf->getPageWidth();
		$this->pdf->Line($wide - $x1, $y1, $wide - $x2, $y2, ...$rest);
	}

	/**
	 * @param	float	$x			From the left edge, as the template sees it
	 * @param	float	$y			From the top
	 * @param	float	$w			Width
	 * @param	float	$h			Height
	 * @param	mixed	...$rest	Its style
	 * @return	void
	 */
	public function Rect($x, $y, $w, $h, ...$rest)
	{
		$this->pdf->Rect($this->pdf->getPageWidth() - $x - $w, $y, $w, $h, ...$rest);
	}

	/**
	 * @param	float	$x			From the left edge, as the template sees it
	 * @param	float	$y			From the top
	 * @param	float	$w			Width
	 * @param	float	$h			Height
	 * @param	float	$r			The corners' radius
	 * @param	string	$corners	Which corners: top right, bottom right, bottom left, top left
	 * @param	mixed	...$rest	Its style
	 * @return	void
	 */
	public function RoundedRect($x, $y, $w, $h, $r, $corners = '1111', ...$rest)
	{
		$corners = $corners[3].$corners[2].$corners[1].$corners[0];
		$this->pdf->RoundedRect($this->pdf->getPageWidth() - $x - $w, $y, $w, $h, $r, $corners, ...$rest);
	}

	/**
	 * A picture, such as the logo: with only its height given, its width comes from the file.
	 *
	 * @param	string		$file		Path
	 * @param	float|null	$x			From the left edge, as the template sees it
	 * @param	float|null	$y			From the top
	 * @param	float		$w			Width, 0 to keep its proportions
	 * @param	float		$h			Height, 0 to keep its proportions
	 * @param	mixed		...$rest	Everything after that
	 * @return	mixed
	 */
	public function Image($file, $x = null, $y = null, $w = 0, $h = 0, ...$rest)
	{
		if ($x === null || $x === '') {
			$x = $this->x;
		}
		$wide = $w;
		if (!$wide) {
			$size = @getimagesize($file);
			if (empty($size[0]) || empty($size[1]) || !$h) {
				return $this->pdf->Image($file, $x, $y, $w, $h, ...$rest);
			}
			$wide = $h * $size[0] / $size[1];
		}
		return $this->pdf->Image($file, $this->pdf->getPageWidth() - $x - $wide, $y, $w, $h, ...$rest);
	}

	/**
	 * A QR code.
	 *
	 * @param	string		$code		What it says
	 * @param	string		$type		Its kind
	 * @param	float|null	$x			From the left edge, as the template sees it
	 * @param	float|null	$y			From the top
	 * @param	float		$w			Width
	 * @param	float		$h			Height
	 * @param	mixed		...$rest	Everything after that
	 * @return	void
	 */
	public function write2DBarcode($code, $type, $x = null, $y = null, $w = 0, $h = 0, ...$rest)
	{
		$from = ($x === null || $x === '') ? $this->x : $x;
		$this->pdf->write2DBarcode($code, $type, $this->pdf->getPageWidth() - $from - $w, $y, $w, $h, ...$rest);
	}
}
