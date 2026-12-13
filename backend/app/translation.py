"""English translation service.

Translation is intentionally separate from classification: the classifier only
sees the Bangla text and never uses the translation. This module calls an
external translation provider at request time and reports failures honestly
instead of returning a placeholder sentence.
"""

from __future__ import annotations

import logging
from collections import OrderedDict
from typing import Any

import requests
from deep_translator import GoogleTranslator

from .config import Settings, get_settings

logger = logging.getLogger("bhashaguard.translation")


class TranslationError(RuntimeError):
    pass


class TranslationService:
    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()
        self._cache: OrderedDict[str, str] = OrderedDict()
        self._cache_lock = __import__("threading").Lock()

    def _remember(self, key: str, value: str) -> None:
        with self._cache_lock:
            self._cache[key] = value
            self._cache.move_to_end(key)
            while len(self._cache) > self.settings.translation_cache_size:
                self._cache.popitem(last=False)

    def translate(self, text: str, target: str = "en") -> dict[str, Any]:
        text = (text or "").strip()
        if not text:
            raise TranslationError("Text is empty.")
        if len(text) > self.settings.max_text_length:
            raise TranslationError(
                f"Text is longer than the {self.settings.max_text_length} character limit."
            )

        target = (target or "en").lower()
        if target != "en":
            raise TranslationError("Only English (en) translation is supported by this deployment.")

        key = f"{target}:{text}"
        with self._cache_lock:
            cached = self._cache.get(key)
        if cached:
            return self._payload(text, cached, target, cached=True)

        provider = self.settings.translation_provider.lower()
        if provider == "none":
            raise TranslationError(
                "Translation is disabled (TRANSLATION_PROVIDER=none). "
                "The classification result does not depend on translation."
            )
        # Try the configured provider first, then fall back to the others.
        order = {
            "libretranslate": ["libretranslate", "google", "mymemory"],
            "mymemory": ["mymemory", "google"],
        }.get(provider, ["google", "mymemory"])
        methods = {
            "google": self._google,
            "mymemory": self._mymemory,
            "libretranslate": self._libretranslate,
        }

        translation = ""
        used = order[0]
        last_error: TranslationError | None = None
        for name in order:
            try:
                translation = methods[name](text, target)
                used = name
                break
            except TranslationError as exc:
                last_error = exc
                logger.warning("Translation provider '%s' failed: %s", name, exc)
        else:
            raise last_error or TranslationError("No translation provider is available.")

        if not translation:
            raise TranslationError("The translation provider returned an empty result.")
        self._remember(key, translation)
        return self._payload(text, translation, target, cached=False, provider=used)

    def _google(self, text: str, target: str) -> str:
        try:
            return GoogleTranslator(source="bn", target=target).translate(text) or ""
        except Exception as exc:  # noqa: BLE001
            logger.warning("Google translation failed: %s", exc)
            raise TranslationError(
                "The translation provider is unreachable. This does not affect the classification."
            ) from exc

    def _mymemory(self, text: str, target: str) -> str:
        """Free fallback provider (no API key). Limited to ~500 bytes per request."""
        if len(text.encode("utf-8")) > 480:
            raise TranslationError(
                "Text is too long for the fallback translation service. "
                "This does not affect the classification."
            )
        try:
            response = requests.get(
                "https://api.mymemory.translated.net/get",
                params={"q": text, "langpair": f"bn|{target}"},
                timeout=15,
            )
            response.raise_for_status()
            body = response.json()
        except (requests.RequestException, ValueError) as exc:
            logger.warning("MyMemory translation failed: %s", exc)
            raise TranslationError(
                "The translation provider is unreachable. This does not affect the classification."
            ) from exc
        translated = ((body or {}).get("responseData") or {}).get("translatedText")
        if not translated or str(translated).upper().startswith(("MYMEMORY WARNING", "QUERY LENGTH")):
            raise TranslationError("The fallback translation service returned no result.")
        return str(translated)

    def _libretranslate(self, text: str, target: str) -> str:
        base_url = (self.settings.libretranslate_url or "").rstrip("/")
        if not base_url:
            raise TranslationError("LIBRETRANSLATE_URL is not configured.")
        payload: dict[str, Any] = {
            "q": text,
            "source": "bn",
            "target": target,
            "format": "text",
        }
        if self.settings.libretranslate_api_key:
            payload["api_key"] = self.settings.libretranslate_api_key
        try:
            response = requests.post(f"{base_url}/translate", json=payload, timeout=20)
            response.raise_for_status()
            body = response.json()
        except requests.RequestException as exc:
            raise TranslationError("LibreTranslate request failed.") from exc
        except ValueError as exc:
            raise TranslationError("LibreTranslate returned invalid JSON.") from exc
        translated = body.get("translatedText") if isinstance(body, dict) else None
        if not translated:
            raise TranslationError("LibreTranslate returned no translated text.")
        return str(translated)

    def _payload(
        self, text: str, translation: str, target: str, cached: bool, provider: str | None = None
    ) -> dict[str, Any]:
        return {
            "text": text,
            "translation": translation,
            "source_lang": "bn",
            "target_lang": target,
            "provider": provider or self.settings.translation_provider.lower(),
            "cached": cached,
            "note": "Translation is produced by an external service and is not used by the classifier.",
        }


service = TranslationService()
