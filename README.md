# Pocket Ledger

Pocket Ledger is an offline personal finance app built with Expo, React Native, and TypeScript. It helps record income and expenses, transfer money between payment types, and track borrowed or lent money.

Financial data is stored locally on the device in SQLite. Custom payment types can be added, and monthly balances are calculated with carried-forward totals.

## Features

- Add, edit, and view income and expense transactions
- Organize transactions by category and payment type
- Transfer funds between Pocket money, Account, or custom payment types
- View balances and recent transactions by month
- Browse expandable monthly history reports
- Compare monthly income and expenses in a chart
- Track cash loans and credit purchases
- Record loan repayments and outstanding balances
- Prevent lending more than the selected payment type's available balance
- Store data offline with the Expo SQLite database

## Technology

- React Native 0.88
- Expo SDK 58
- TypeScript
- React Navigation
- NativeWind and Tailwind CSS
- Expo SQLite
- Expo Secure Store
- Expo Crypto
- Day.js

## Requirements

- Node.js
- npm
- Git
- Android Studio and an emulator, or a physical Android device

## Getting Started

Clone the repository:

```bash
git clone https://github.com/rambo200211/Pocket-ledger.git
cd Pocket-ledger
```

Install dependencies:

```bash
npm install
```

Start the Expo development server:

```bash
npm start
```

Run on Android:

```bash
npm run android
```

Run the TypeScript checker:

```bash
npm run typecheck
```

## Project Structure

```text
.
|-- App.tsx             # Navigation and app entry screen
|-- index.ts            # Expo root component registration
|-- src/
|   |-- Home.tsx        # Balance, monthly totals, and transaction list
|   |-- Add.tsx         # Add/edit transactions
|   |-- Transaction.tsx # Transaction details
|   |-- History.tsx     # Expandable monthly history
|   |-- Charts.tsx      # Monthly income and expense chart
|   |-- Loans.tsx       # Borrowed, lent, credit, and repayment records
|   |-- database.ts     # SQLite schema and data operations
|   |-- model.ts        # Shared types and formatting helpers
|   |-- useLedger.ts    # Ledger loading state
|   `-- components.tsx  # Shared UI states
|-- android/            # Generated Android project
|-- eas.json            # EAS build profiles
`-- app.json            # Expo application configuration
```

## Local Data

The app uses `ledger.db` through Expo SQLite. Its database tables include:

- `transactions` for income and expense records
- `transfers` for movement between payment types
- `loans` for borrowed and lent money
- `loan_repayments` for repayment records
- `payment_types` for Pocket money, Account, and custom payment types
- `monthly_summary` for calculated monthly totals

The database encryption key is stored with Expo Secure Store when the native SQLite build provides SQLCipher support. Clearing app data or uninstalling the app removes the local records.

## Android APK Build

The repository includes an EAS preview profile that produces an APK.

Install the EAS CLI and sign in:

```bash
npm install --global eas-cli
eas login
```

Build the preview APK:

```bash
eas build --platform android --profile preview
```

The generated APK can be downloaded from the Expo build page and installed on an Android device.

## Development

Create a focused branch before making changes:

```bash
git checkout -b feature/your-feature
```

Before committing:

- Run `npm run typecheck`
- Test transaction entry and editing
- Test monthly totals and carry-forward behavior
- Test payment transfers and custom payment types
- Test loan creation and repayments
- Test the Android app on a device or emulator
- Do not commit generated build output, signing keys, local database files, or credentials

## License

No license is currently specified. The repository owner should add a license file before the project is offered for open-source use.
