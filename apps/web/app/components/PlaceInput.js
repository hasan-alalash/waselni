"use client";

import { useEffect, useId, useRef, useState } from "react";
import Icon from "./Icon";
import { formatRideCount } from "@waselni/shared/format";

const DEBOUNCE_MS = 200;

// حقل مكان مع اقتراحات من الأماكن التي فيها رحلات فعلاً (/api/places).
// يتبع نمط combobox: الأسهم تتنقل، Enter يختار، Escape يغلق.
export default function PlaceInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  icon = "pin",
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [places, setPlaces] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const blurTimer = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/places?q=${encodeURIComponent(value.trim())}`,
          { signal: controller.signal },
        );
        const data = await response.json();
        setPlaces(
          (data.places || []).filter((place) => place.name !== value.trim()),
        );
        setActiveIndex(-1);
      } catch (error) {
        if (error.name !== "AbortError") setPlaces([]);
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, open]);

  function choose(name) {
    onChange(name);
    setOpen(false);
  }

  function handleKeyDown(event) {
    if (!open || places.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % places.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? places.length - 1 : index - 1));
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      choose(places[activeIndex].name);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  const expanded = open && places.length > 0;

  return (
    <div className="place-input">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="relative">
        <Icon name={icon} size={18} className="place-input-icon" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            expanded && activeIndex >= 0
              ? `${listId}-${activeIndex}`
              : undefined
          }
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            clearTimeout(blurTimer.current);
            setOpen(true);
          }}
          // التأخير يسمح بالنقر على اقتراح قبل إغلاق القائمة.
          onBlur={() => {
            blurTimer.current = setTimeout(() => setOpen(false), 150);
          }}
          onKeyDown={handleKeyDown}
          className="field place-input-field"
        />
        {expanded && (
          <ul id={listId} role="listbox" className="place-suggestions">
            {places.map(({ name, rides }, index) => (
              <li
                key={name}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                className={index === activeIndex ? "is-active" : ""}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(name)}
              >
                <Icon name="pin" size={16} />
                <span className="flex-1 truncate">{name}</span>
                {rides > 0 && (
                  <span className="text-xs text-muted">
                    {formatRideCount(rides)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
