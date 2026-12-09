import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../services/navigation_service.dart';

/// Shared navigation helpers for FightDFear screens.
class FdfNav {
  FdfNav._();

  static void goBack(BuildContext context) => NavigationService.goBack(context);

  static void goHome(BuildContext context) => NavigationService.goHome(context);
}

/// AppBar with consistent Back (when the stack allows) and Home actions.
class FdfAppBar extends StatelessWidget implements PreferredSizeWidget {
  const FdfAppBar({
    super.key,
    this.leading,
    this.automaticallyImplyLeading = true,
    this.title,
    this.actions,
    this.flexibleSpace,
    this.bottom,
    this.elevation,
    this.scrolledUnderElevation,
    this.shadowColor,
    this.surfaceTintColor,
    this.backgroundColor,
    this.foregroundColor,
    this.iconTheme,
    this.actionsIconTheme,
    this.centerTitle,
    this.titleSpacing,
    this.toolbarHeight,
    this.leadingWidth,
    this.toolbarTextStyle,
    this.titleTextStyle,
    this.systemOverlayStyle,
    this.forceMaterialTransparency = false,
    this.clipBehavior,
    this.shape,
    this.primary = true,
    this.excludeHeaderSemantics = false,
    this.showHome = true,
    this.showBack = true,
  });

  final Widget? leading;
  final bool automaticallyImplyLeading;
  final Widget? title;
  final List<Widget>? actions;
  final Widget? flexibleSpace;
  final PreferredSizeWidget? bottom;
  final double? elevation;
  final double? scrolledUnderElevation;
  final Color? shadowColor;
  final Color? surfaceTintColor;
  final Color? backgroundColor;
  final Color? foregroundColor;
  final IconThemeData? iconTheme;
  final IconThemeData? actionsIconTheme;
  final bool? centerTitle;
  final double? titleSpacing;
  final double? toolbarHeight;
  final double? leadingWidth;
  final TextStyle? toolbarTextStyle;
  final TextStyle? titleTextStyle;
  final SystemUiOverlayStyle? systemOverlayStyle;
  final bool forceMaterialTransparency;
  final Clip? clipBehavior;
  final ShapeBorder? shape;
  final bool primary;
  final bool excludeHeaderSemantics;
  final bool showHome;
  final bool showBack;

  @override
  Size get preferredSize => Size.fromHeight(
        (toolbarHeight ?? kToolbarHeight) + (bottom?.preferredSize.height ?? 0),
      );

  @override
  Widget build(BuildContext context) {
    final canPop = ModalRoute.of(context)?.canPop ?? false;
    final hasDrawer = Scaffold.maybeOf(context)?.hasDrawer ?? false;

    Widget? resolvedLeading = leading;
    if (resolvedLeading == null && showBack && canPop && !hasDrawer) {
      resolvedLeading = IconButton(
        tooltip: 'Back',
        icon: const Icon(Icons.arrow_back_rounded),
        onPressed: () => FdfNav.goBack(context),
      );
    }

    final mergedActions = <Widget>[
      ...?actions,
      if (showHome)
        IconButton(
          tooltip: 'Home',
          icon: const Icon(Icons.home_outlined),
          onPressed: () => FdfNav.goHome(context),
        ),
    ];

    return AppBar(
      leading: resolvedLeading,
      automaticallyImplyLeading: resolvedLeading == null && automaticallyImplyLeading,
      title: title,
      actions: mergedActions.isEmpty ? null : mergedActions,
      flexibleSpace: flexibleSpace,
      bottom: bottom,
      elevation: elevation,
      scrolledUnderElevation: scrolledUnderElevation,
      shadowColor: shadowColor,
      surfaceTintColor: surfaceTintColor,
      backgroundColor: backgroundColor,
      foregroundColor: foregroundColor,
      iconTheme: iconTheme,
      actionsIconTheme: actionsIconTheme,
      centerTitle: centerTitle,
      titleSpacing: titleSpacing,
      toolbarHeight: toolbarHeight,
      leadingWidth: leadingWidth,
      toolbarTextStyle: toolbarTextStyle,
      titleTextStyle: titleTextStyle,
      systemOverlayStyle: systemOverlayStyle,
      forceMaterialTransparency: forceMaterialTransparency,
      clipBehavior: clipBehavior ?? Clip.none,
      shape: shape,
      primary: primary,
      excludeHeaderSemantics: excludeHeaderSemantics,
    );
  }
}
