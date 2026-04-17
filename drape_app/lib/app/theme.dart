import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

const kPrimary = Color(0xFF8B1A2B);
const kPrimaryDark = Color(0xFF6B0F20);
const kPrimarySoft = Color(0xFFF5E4E6);
const kSecondary = Color(0xFFD4A843);
const kSecondarySoft = Color(0xFFF9EED2);
const kAccent = Color(0xFF1A6B4A);
const kBg = Color(0xFFFDF8F0);
const kSurface = Color(0xFFFAF3E8);
const kTextPrimary = Color(0xFF2D1B14);
const kTextSecondary = Color(0xFF6B5E57);
const kBorder = Color(0xFFE8DDD0);
const kBorderSoft = Color(0xFFF1E8DB);
const kSuccess = Color(0xFF2E7D4F);
const kError = Color(0xFFD63031);
const kWarning = Color(0xFFE17055);

// Reusable design tokens
const kRadiusSm = 10.0;
const kRadiusMd = 16.0;
const kRadiusLg = 24.0;
const kRadiusFull = 999.0;

const kShadowSoft = <BoxShadow>[
  BoxShadow(color: Color(0x0A2D1B14), blurRadius: 18, offset: Offset(0, 6)),
];

// ── Dark mode constants ──
const kBgDark = Color(0xFF1A1A1A);
const kSurfaceDark = Color(0xFF242424);
const kTextPrimaryDark = Color(0xFFF0ECE6);
const kTextSecondaryDark = Color(0xFF9E9690);
const kBorderDark = Color(0xFF3A3533);
const kBorderSoftDark = Color(0xFF2E2B29);
const kPrimarySoftDark = Color(0xFF3A1E24);
const kSecondarySoftDark = Color(0xFF3A3220);

ThemeData buildTheme() {
  final base = ThemeData.light(useMaterial3: true);
  final textTheme = GoogleFonts.poppinsTextTheme(base.textTheme).copyWith(
    displayLarge: GoogleFonts.playfairDisplay(fontWeight: FontWeight.w700, color: kTextPrimary),
    displayMedium: GoogleFonts.playfairDisplay(fontWeight: FontWeight.w700, color: kTextPrimary),
    headlineLarge: GoogleFonts.playfairDisplay(fontWeight: FontWeight.w700, color: kTextPrimary),
    headlineMedium: GoogleFonts.playfairDisplay(fontWeight: FontWeight.w600, color: kTextPrimary),
    headlineSmall: GoogleFonts.playfairDisplay(fontWeight: FontWeight.w600, color: kTextPrimary),
    titleLarge: GoogleFonts.playfairDisplay(fontWeight: FontWeight.w600, color: kTextPrimary),
  );

  return base.copyWith(
    scaffoldBackgroundColor: kBg,
    colorScheme: ColorScheme.fromSeed(
      seedColor: kPrimary,
      primary: kPrimary,
      secondary: kSecondary,
      surface: Colors.white,
      error: kError,
    ),
    textTheme: textTheme,
    appBarTheme: AppBarTheme(
      backgroundColor: Colors.white.withValues(alpha: 0.95),
      foregroundColor: kTextPrimary,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: GoogleFonts.playfairDisplay(
        color: kPrimary,
        fontWeight: FontWeight.w800,
        fontSize: 24,
        letterSpacing: 3,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: kPrimary,
        foregroundColor: Colors.white,
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusFull)),
        textStyle: GoogleFonts.poppins(fontWeight: FontWeight.w600, fontSize: 14, letterSpacing: 0.3),
        minimumSize: const Size(0, 48),
        elevation: 0,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: kPrimary,
        side: const BorderSide(color: kBorder, width: 1.2),
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusFull)),
        textStyle: GoogleFonts.poppins(fontWeight: FontWeight.w600, fontSize: 14),
        minimumSize: const Size(0, 44),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(kRadiusMd),
        borderSide: const BorderSide(color: kBorder),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(kRadiusMd),
        borderSide: const BorderSide(color: kBorder),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(kRadiusMd),
        borderSide: const BorderSide(color: kPrimary, width: 1.5),
      ),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(kRadiusMd),
        side: const BorderSide(color: kBorderSoft),
      ),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: Colors.white,
      selectedColor: kPrimary,
      labelStyle: GoogleFonts.poppins(fontSize: 12, color: kTextPrimary, fontWeight: FontWeight.w500),
      secondaryLabelStyle: GoogleFonts.poppins(fontSize: 12, color: Colors.white, fontWeight: FontWeight.w600),
      side: const BorderSide(color: kBorder),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusFull)),
    ),
    dividerColor: kBorderSoft,
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(kRadiusLg)),
      ),
    ),
  );
}

ThemeData buildDarkTheme() {
  final base = ThemeData.dark(useMaterial3: true);
  final textTheme = GoogleFonts.poppinsTextTheme(base.textTheme).copyWith(
    displayLarge: GoogleFonts.playfairDisplay(fontWeight: FontWeight.w700, color: kTextPrimaryDark),
    displayMedium: GoogleFonts.playfairDisplay(fontWeight: FontWeight.w700, color: kTextPrimaryDark),
    headlineLarge: GoogleFonts.playfairDisplay(fontWeight: FontWeight.w700, color: kTextPrimaryDark),
    headlineMedium: GoogleFonts.playfairDisplay(fontWeight: FontWeight.w600, color: kTextPrimaryDark),
    headlineSmall: GoogleFonts.playfairDisplay(fontWeight: FontWeight.w600, color: kTextPrimaryDark),
    titleLarge: GoogleFonts.playfairDisplay(fontWeight: FontWeight.w600, color: kTextPrimaryDark),
  );

  return base.copyWith(
    scaffoldBackgroundColor: kBgDark,
    colorScheme: ColorScheme.fromSeed(
      seedColor: kPrimary,
      brightness: Brightness.dark,
      primary: kPrimary,
      secondary: kSecondary,
      surface: kSurfaceDark,
      error: kError,
    ),
    textTheme: textTheme,
    appBarTheme: AppBarTheme(
      backgroundColor: kSurfaceDark.withValues(alpha: 0.95),
      foregroundColor: kTextPrimaryDark,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: GoogleFonts.playfairDisplay(
        color: kSecondary,
        fontWeight: FontWeight.w800,
        fontSize: 24,
        letterSpacing: 3,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: kPrimary,
        foregroundColor: Colors.white,
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusFull)),
        textStyle: GoogleFonts.poppins(fontWeight: FontWeight.w600, fontSize: 14, letterSpacing: 0.3),
        minimumSize: const Size(0, 48),
        elevation: 0,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: kSecondary,
        side: const BorderSide(color: kBorderDark, width: 1.2),
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusFull)),
        textStyle: GoogleFonts.poppins(fontWeight: FontWeight.w600, fontSize: 14),
        minimumSize: const Size(0, 44),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: kSurfaceDark,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(kRadiusMd),
        borderSide: const BorderSide(color: kBorderDark),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(kRadiusMd),
        borderSide: const BorderSide(color: kBorderDark),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(kRadiusMd),
        borderSide: const BorderSide(color: kPrimary, width: 1.5),
      ),
    ),
    cardTheme: CardThemeData(
      color: kSurfaceDark,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(kRadiusMd),
        side: const BorderSide(color: kBorderSoftDark),
      ),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: kSurfaceDark,
      selectedColor: kPrimary,
      labelStyle: GoogleFonts.poppins(fontSize: 12, color: kTextPrimaryDark, fontWeight: FontWeight.w500),
      secondaryLabelStyle: GoogleFonts.poppins(fontSize: 12, color: Colors.white, fontWeight: FontWeight.w600),
      side: const BorderSide(color: kBorderDark),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusFull)),
    ),
    dividerColor: kBorderSoftDark,
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: kSurfaceDark,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(kRadiusLg)),
      ),
    ),
  );
}
