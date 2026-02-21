/**
 * useAutocomplete hook
 * Manages keyboard navigation, open/close state, and click-outside
 * for autocomplete dropdown inputs.
 */
import { useState, useRef, useEffect, useCallback } from 'react';
import type { AutocompleteNode } from './autocomplete';

export function useAutocomplete(suggestions: AutocompleteNode[], inputValue: string) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Open dropdown when input has enough chars and suggestions exist
  useEffect(() => {
    setIsOpen(inputValue.length >= 2 && suggestions.length > 0);
    setSelectedIndex(0);
  }, [inputValue, suggestions.length]);

  const handleClickOutside = useCallback((e: MouseEvent) => {
    const target = e.target as Node;
    if (
      dropdownRef.current && !dropdownRef.current.contains(target) &&
      inputRef.current && !inputRef.current.contains(target)
    ) {
      setIsOpen(false);
    }
  }, []);

  useEffect(() => {
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [handleClickOutside]);

  // Keyboard navigation handler
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => Math.min(prev + 1, suggestions.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => Math.max(prev - 1, 0));
      } else if (e.key === 'Escape') {
        setIsOpen(false);
      }
    },
    [isOpen, suggestions.length]
  );

  return {
    selectedIndex,
    setSelectedIndex,
    isOpen,
    setIsOpen,
    inputRef,
    dropdownRef,
    handleKeyDown,
  };
}
