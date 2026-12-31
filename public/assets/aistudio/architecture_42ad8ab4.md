# Architecture

## Goal
A private, offline app that helps my friend reduce body fat gradually, especially around her tummy, through balanced meals and regular movement. No starving, no guilt, just consistency.

## 🌿 My daily weight-loss routine

**My goal:** To lose weight gradually, reduce overall body fat, improve my health and work towards my target weight of 55 kg.

> App note: 55 kg is not a firm target. It depends on height and health, so the app doesn't hard-code it.

### 🌅 Morning
- Wake up and drink a glass of water.
- Have breakfast.
- Breakfast options:
  - Tom Brown with milk (moderate portion).
  - 2 boiled eggs with a banana.
  - Eggs with a little bread.
- Do 10–20 minutes of walking or gentle exercise.

### ☀️ Lunch
Choose a balanced meal, such as:
- Rice with eggs and vegetables.
- Rice with beans.
- Rice with chicken and vegetables.
- Beans with plantain.

Keep portions moderate and include protein and vegetables.

### 🌙 Supper
Have a satisfying but moderate meal.

Options:
- Beans with ripe plantain.
- Rice with vegetables and eggs.
- Chicken with vegetables.
- Other available balanced homemade meals.

### 💧 Throughout the day
- Drink enough water.
- Chilled water is perfectly fine.
- Eat vegetables regularly.
- Include protein in my meals.
- Avoid excessive oil and sugary drinks.

### 🚶‍♀️ Exercise
- Walk for 10–20 minutes in the morning or evening.
- Do gentle home exercises.
- Stretch regularly.
- Gradually work towards 150 minutes of moderate physical activity weekly.

### ❤️ Important rules
1. No starving myself.
2. No deliberately skipping meals to lose weight.
3. No extremely tiny food portions.
4. Avoid excessive sugary foods and drinks.
5. Eat balanced meals consistently.
6. Get enough sleep.
7. Be patient and consistent.

**Remember:** Weight loss is a gradual process. I don't need to starve myself to achieve results. I need consistency, balanced meals, movement and patience.

**My motto:** No starving, no guilt, just consistency! ❤️

## Stack
| Part | Choice |
|---|---|
| Screens | React, TypeScript, Vite |
| Android app | Capacitor |
| Storage | Capacitor Preferences (on the phone) |
| Reminders | Capacitor Local Notifications |
| Build and release | GitHub Actions and GitHub Releases |

There is no server or login in v1. Supabase can be added later.

## Structure
```
Screens (Today, Meals, Exercise, Progress, Settings)
        |
App logic (checklist, weekly minutes, progress)
        |
Storage module  ->  Capacitor Preferences
```
Only the storage module reads or writes data, so a later change of storage stays in one place.

## Phone as ID
On first launch the app creates a random ID and saves it on the phone. No hardware identifiers are read. The ID and data survive refreshes, restarts and updates.

They can be lost if she uninstalls, clears app data or changes phones. Export and import (v1.0) covers this. An ID alone is not a backup.

## Data
| Record | Fields |
|---|---|
| Profile | id, createdAt, schemaVersion |
| Day | date, water, meals, stretch, sleep |
| Activity | date, type, minutes |
| Measurement | date, waist, weight (optional) |
| Reminder | type, time, enabled |

`schemaVersion` lets updates convert old data instead of losing it.

## Pipeline
- **Pull request:** install, lint, type-check, test.
- **Merge to main:** the same, then a test APK.
- **Tag `v*`:** build the web app, `npx cap sync android`, build a signed APK with Gradle, publish to GitHub Releases.

## Safety and privacy
- Keep the signing key backed up and in GitHub Secrets. Keep the same app ID and key so updates install over the old app.
- Increase the Android version code every release.
- Never commit her measurements or keys.
