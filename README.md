# VCTS – Virtual Conference Translation System

VCTS (Virtual Conference Translation System) is a web-based application developed to improve communication during multilingual virtual meetings and conferences. The platform provides real-time subtitle generation and translation support to help users understand conversations across different languages.

The project is built using React, TypeScript, Vite, Tailwind CSS, and Supabase integration.



#  Setup Instructions

 1️ Clone the Repository

```bash
git clone https://github.com/ARFAbano/VCTS.git


 2️ Navigate to the Project Directory

```bash
cd VCTS/VCTS/VCT


 3️ Install Dependencies

```bash
npm install


 4️ Run the Development Server

```bash
npm run dev


 5️ Open in Browser

```bash
http://localhost:5173

#  Architecture Overview

The project follows a component-based frontend architecture.

## Frontend Layer

Built using React and TypeScript for:

* User interface management
* Conference screens
* Subtitle rendering
* Responsive layouts
* Component handling

## Styling Layer

Tailwind CSS is used for:

* Responsive design
* UI styling
* Layout management

## Service Layer

Supabase integration is used for:

* Backend connectivity
* Data handling
* Service management

## Workflow


User Speech
     ↓
Speech Recognition
     ↓
Text Conversion
     ↓
Language Translation
     ↓
Live Subtitle Display

#  Assumptions and Implementation Details

## Assumptions

* Users have stable internet connectivity.
* Browser microphone permissions are enabled.
* Speech clarity affects translation accuracy.
* The project is intended for educational and demonstration purposes.



## Implementation Details

* Vite is used for faster development and optimized builds.
* React components are used to create reusable UI elements.
* TypeScript improves maintainability and type safety.
* Tailwind CSS is used for responsive and modern interface design.
* Supabase integration is included for backend/service support.
* Modular folder structure improves scalability and project organization.
