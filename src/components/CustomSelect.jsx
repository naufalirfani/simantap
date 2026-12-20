import { useState, useRef, useEffect } from "react";
import PropTypes from "prop-types";

/**
 * Non-searchable custom dropdown styled identically to SearchableSelect.
 */
const CustomSelect = ({
  value,
  onChange,
  options = [],
  placeholder = "Pilih...",
  disabled = false,
  clearable = false,
  className = "",
  buttonClassName = "",
  id,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [dropdownPosition, setDropdownPosition] = useState({
    top: 0,
    left: 0,
    width: 0,
  });
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);

  // Calculate dropdown position and track scrollable ancestors
  useEffect(() => {
    if (isOpen && dropdownRef.current && triggerRef.current) {
      const updatePosition = () => {
        const anchor = triggerRef.current;
        if (anchor) {
          const rect = anchor.getBoundingClientRect();
          setDropdownPosition({
            top: rect.bottom,
            left: rect.left,
            width: rect.width,
          });
        }
      };

      updatePosition();

      const handleScroll = () => updatePosition();

      const ancestors = [];
      let el = dropdownRef.current.parentElement;
      while (el && el !== document.body) {
        try {
          const style = window.getComputedStyle(el);
          const overflowY = style.overflowY;
          if (
            overflowY === "auto" ||
            overflowY === "scroll" ||
            el.scrollHeight > el.clientHeight
          ) {
            ancestors.push(el);
          }
        } catch {
          // ignore
        }
        el = el.parentElement;
      }

      ancestors.forEach((a) =>
        a.addEventListener("scroll", handleScroll, { passive: true })
      );
      window.addEventListener("scroll", handleScroll, { passive: true });
      window.addEventListener("resize", handleScroll);

      return () => {
        ancestors.forEach((a) =>
          a.removeEventListener("scroll", handleScroll, { passive: true })
        );
        window.removeEventListener("scroll", handleScroll);
        window.removeEventListener("resize", handleScroll);
      };
    }
  }, [isOpen]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedOption = options.find(
    (opt) => String(opt.value) === String(value ?? "")
  );
  const displayValue = selectedOption ? selectedOption.label : "";
  const hasValue =
    value !== undefined && value !== null && String(value) !== "";

  const handleSelect = (selectedValue) => {
    onChange(selectedValue);
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange("");
    setIsOpen(false);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (!isOpen && (e.key === "Enter" || e.key === " " || e.key === "ArrowDown")) {
      setIsOpen(true);
      const currentIdx = options.findIndex(
        (opt) => String(opt.value) === String(value ?? "")
      );
      setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);
      e.preventDefault();
      return;
    }

    if (!isOpen) return;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev < options.length - 1 ? prev + 1 : prev
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : 0));
        break;
      case "Enter":
        e.preventDefault();
        if (highlightedIndex >= 0 && options[highlightedIndex]) {
          handleSelect(options[highlightedIndex].value);
        }
        break;
      case "Escape":
        setIsOpen(false);
        break;
      default:
        break;
    }
  };

  return (
    <div ref={dropdownRef} className={`relative ${className}`}>
      <div
        ref={triggerRef}
        id={id}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => {
          if (disabled) return;
          setIsOpen((prev) => !prev);
        }}
        onKeyDown={handleKeyDown}
        className={`w-full px-3 ${
          clearable && hasValue && !disabled ? "pr-16" : "pr-10"
        } h-[40px] border rounded-lg text-sm text-left transition-colors flex items-center ${
          disabled
            ? "bg-gray-100 dark:bg-gray-600 border-gray-200 dark:border-gray-600 cursor-not-allowed text-gray-500 dark:text-gray-300"
            : "bg-white dark:bg-gray-600 border-gray-300 dark:border-gray-500 text-gray-900 dark:text-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-500"
        } ${buttonClassName}`}
      >
        <span className="truncate flex-1">
          {displayValue ? (
            displayValue
          ) : (
            <span className="text-gray-400">{placeholder}</span>
          )}
        </span>

        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 pointer-events-none">
          {clearable && hasValue && !disabled && (
            <button
              onClick={handleClear}
              className="p-1 hover:bg-gray-200 dark:hover:bg-gray-500 rounded transition-colors cursor-pointer pointer-events-auto"
              type="button"
              aria-label="Hapus pilihan"
            >
              <i
                className="fas fa-times text-sm text-gray-500 dark:text-gray-400"
                aria-hidden="true"
              />
            </button>
          )}
          {disabled ? (
            <i
              className="fas fa-lock text-sm text-gray-400"
              aria-hidden="true"
            />
          ) : (
            <i
              className={`fas fa-chevron-down text-sm text-gray-400 transition-transform ${
                isOpen ? "transform rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          )}
        </div>
      </div>

      {isOpen && (
        <div
          role="listbox"
          className="fixed z-[9999] mt-1 bg-white dark:bg-gray-600 border border-gray-300 dark:border-gray-500 rounded-lg shadow-lg max-h-60 overflow-auto"
          style={{
            position: "fixed",
            top: `${dropdownPosition.top}px`,
            left: `${dropdownPosition.left}px`,
            width: `${Math.max(dropdownPosition.width, 100)}px`,
          }}
        >
          {options.length === 0 ? (
            <div className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">
              Tidak ada data
            </div>
          ) : (
            options.map((option, index) => {
              const selected =
                String(option.value) === String(value ?? "");
              return (
                <div
                  key={String(option.value)}
                  role="option"
                  aria-selected={selected}
                  onClick={() => handleSelect(option.value)}
                  className={`px-3 py-2 text-sm cursor-pointer transition-colors flex items-center gap-2 ${
                    index === highlightedIndex
                      ? "bg-[#E7F3FF] dark:bg-teal-900"
                      : "hover:bg-gray-100 dark:hover:bg-gray-700"
                  } ${
                    selected
                      ? "bg-teal-50 dark:bg-teal-950 font-medium"
                      : ""
                  } text-gray-900 dark:text-gray-100`}
                >
                  <span className="flex-1">{option.label}</span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

CustomSelect.propTypes = {
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.oneOfType([PropTypes.string, PropTypes.number])
        .isRequired,
      label: PropTypes.string.isRequired,
    })
  ).isRequired,
  placeholder: PropTypes.string,
  disabled: PropTypes.bool,
  clearable: PropTypes.bool,
  className: PropTypes.string,
  buttonClassName: PropTypes.string,
  id: PropTypes.string,
};

export default CustomSelect;
