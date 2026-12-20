"""Development-default constants (DD-10, DD-11). NOT APPROVED values: reversible dev defaults.

All input limits and audio-check windows live here so they can change in one place.
"""

from decimal import Decimal

APP_VERSION = "0.1.0-phase1"
API_PREFIX = "/api/v1"
BUILD_LABEL = "development"

# DD-10: input limits
NAME_MAX = 80
TARGET_ROLES_MAX = 5
TARGET_ROLE_LEN_MAX = 60
KEY_SKILLS_MAX = 15
KEY_SKILL_LEN_MAX = 40
CUSTOM_ROLE_MAX = 80
VOICE_ID_MAX = 64
YEARS_MIN = Decimal("0")
YEARS_MAX = Decimal("50")

# DD-11: audio check "no input detected" window (ms); the client reads it from /config/public
AUDIO_NO_INPUT_WINDOW_MS = 4000

DURATIONS_MINUTES = (15, 30, 45)
CANDIDATE_TYPES = ("student", "fresher", "experienced")
SESSION_TTL_DEV_DEFAULT_MINUTES = 120  # dev default, flagged (DD-04)
