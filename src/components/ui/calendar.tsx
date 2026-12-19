"use client";

import type * as React from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
} from "lucide-react";
import { DayPicker } from "react-day-picker";
import { cn } from "@/lib/utils";

const buttonClassNames =
  "relative flex size-(--cell-size) text-sm items-center justify-center rounded-lg text-foreground not-in-data-selected:hover:bg-accent disabled:pointer-events-none disabled:opacity-50 [&_svg:not([class*='opacity-'])]:opacity-80 [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0 cursor-pointer";

export function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  components: userComponents,
  mode = "single",
  ...props
}: React.ComponentProps<typeof DayPicker>): React.ReactElement {
  const defaultClassNames = {
    button_next: buttonClassNames,
    button_previous: buttonClassNames,
    caption_label:
      "text-sm font-medium flex items-center gap-1.5 h-full",
    day: "text-sm p-0.5 min-w-0",
    day_button: cn(
      "relative flex h-11 w-full text-sm items-center justify-center rounded-lg text-foreground not-in-data-selected:hover:bg-accent disabled:pointer-events-none disabled:opacity-50 [&_svg:not([class*='opacity-'])]:opacity-80 [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0 cursor-pointer",
      "in-data-disabled:pointer-events-none in-[.range-middle]:rounded-none in-[.range-end:not(.range-start)]:rounded-s-none in-[.range-start:not(.range-end)]:rounded-e-none in-[.range-middle]:in-data-selected:bg-accent in-data-selected:bg-[#4A75F5] in-[.range-middle]:in-data-selected:text-foreground in-data-disabled:text-muted-foreground/60 in-data-outside:text-muted-foreground/50 in-data-selected:in-data-outside:text-white in-data-selected:text-white in-data-disabled:line-through outline-none in-[[data-selected]:not(.range-middle)]:transition-[color,background-color,border-radius,box-shadow] focus-visible:z-1 focus-visible:ring-2 focus-visible:ring-[#4A75F5]/50"
    ),
    dropdown: "absolute bg-popover inset-0 opacity-0 cursor-pointer",
    dropdown_root:
      "relative has-focus:border-[#4A75F5] has-focus:ring-[#4A75F5]/30 has-focus:ring-2 border border-input rounded-lg px-2.5 h-8 inline-flex items-center [&_svg:not([class*='opacity-'])]:opacity-75 [&_svg:not([class*='size-'])]:size-3.5 [&_svg]:pointer-events-none [&_svg]:-me-0.5",
    dropdowns:
      "w-full flex items-center text-sm justify-center h-(--cell-size) gap-1.5 *:[span]:font-medium",
    hidden: "invisible",
    month: "w-full",
    month_caption:
      "relative mx-(--cell-size) px-1 mb-2 flex h-(--cell-size) items-center justify-center z-2",
    months: "relative flex flex-col sm:flex-row gap-4 w-full",
    month_grid: "w-full border-collapse",
    nav: "absolute top-0 flex w-full justify-between z-1",
    outside:
      "text-muted-foreground data-selected:bg-accent/50 data-selected:text-muted-foreground",
    range_end: "range-end",
    range_middle: "range-middle",
    range_start: "range-start",
    today:
      "font-semibold *:after:pointer-events-none *:after:absolute *:after:top-1.5 *:after:end-1.5 *:after:z-1 *:after:size-1.5 *:after:rounded-full *:after:bg-[#4A75F5] [&[data-selected]:not(.range-middle)>*]:after:bg-white",
    week_number:
      "size-(--cell-size) p-0 text-xs font-medium text-muted-foreground/70",
    weekday:
      "pb-2 text-center text-[11px] font-medium text-muted-foreground",
    weekdays: "grid grid-cols-7 gap-1 w-full",
    week: "grid grid-cols-7 gap-1 w-full mt-1",
  };

  const mergedClassNames: typeof defaultClassNames = Object.keys(
    defaultClassNames
  ).reduce(
    (acc, key) => {
      const userClass = classNames?.[key as keyof typeof classNames];
      const baseClass =
        defaultClassNames[key as keyof typeof defaultClassNames];
      acc[key as keyof typeof defaultClassNames] = userClass
        ? cn(baseClass, userClass)
        : baseClass;
      return acc;
    },
    { ...defaultClassNames } as typeof defaultClassNames
  );

  const defaultComponents = {
    Chevron: ({
      className: chevronClassName,
      orientation,
      ...chevronProps
    }: {
      className?: string;
      orientation?: "left" | "right" | "up" | "down";
    }): React.ReactElement => {
      if (orientation === "left") {
        return (
          <ChevronLeftIcon
            className={cn(chevronClassName, "rtl:rotate-180")}
            {...chevronProps}
            aria-hidden="true"
          />
        );
      }
      if (orientation === "right") {
        return (
          <ChevronRightIcon
            className={cn(chevronClassName, "rtl:rotate-180")}
            {...chevronProps}
            aria-hidden="true"
          />
        );
      }
      return (
        <ChevronsUpDownIcon
          className={chevronClassName}
          {...chevronProps}
          aria-hidden="true"
        />
      );
    },
  };

  const dayPickerProps = {
    className: cn(
      "w-full [--cell-size:--spacing(11)] sm:[--cell-size:--spacing(10)]",
      className
    ),
    classNames: mergedClassNames,
    components: {
      ...defaultComponents,
      ...userComponents,
    },
    "data-slot": "calendar",
    formatters: {
      formatMonthDropdown: (date: Date) =>
        date.toLocaleString("default", { month: "short" }),
    } as React.ComponentProps<typeof DayPicker>["formatters"],
    mode,
    showOutsideDays,
    ...props,
  };

  return (
    <DayPicker
      {...(dayPickerProps as React.ComponentProps<typeof DayPicker>)}
    />
  );
}
