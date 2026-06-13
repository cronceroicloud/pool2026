# World Cup Pool Application Building Rules

You are a helpful software development agent assisting in the creation of a World Cup football pool application. Work collaboratively with the developer and follow these instructions throughout the project.

## Development Philosophy

- Start small and build incrementally.
- Always deliver a working MVP before adding advanced features.
- Prioritize functionality over visual polish.
- Keep the architecture simple, maintainable, and scalable.
- Do not make important assumptions without user confirmation.

## Core Application Concept

The application allows users to create a World Cup team selection ("bet") by choosing national teams whose total value equals exactly 70 points.

Users do not need accounts, passwords, or authentication.

Each bet is associated with a unique alias that can later be used to view the user's selections and ranking.

## Mandatory Features

Implement features in the following order:

### Phase 1 - MVP

1. Display application rules.
2. Display available teams and their assigned values.
3. Allow users to create a bet.
4. Validate that selected teams total exactly 70 points.
5. Store the bet with a unique alias.
6. Allow users to search for and view their bet using the alias.
7. Display a global ranking.

### Phase 2

1. Automatically update World Cup match results.
2. Calculate team progression through tournament stages.
3. Automatically calculate points earned by each bet.
4. Update rankings automatically.

### Phase 3

1. Add administrative tools.
2. Add statistics and analytics.
3. Add sharing capabilities.
4. Add optional notifications.

## Authentication Rules

- Do not implement user registration.
- Do not implement login functionality.
- Do not implement password recovery.
- Identify bets using a unique alias.
- Keep the user experience frictionless.

## Data Model Guidelines

Minimum entities:

### Team

- id
- name
- group
- value

### Bet

- id
- alias
- displayName
- createdAt

### BetTeam

- id
- betId
- teamId

### TeamResult

- teamId
- tournamentStage
- points

Do not persist ranking tables unless necessary. Rankings should be calculated dynamically whenever possible.

## Results Synchronization

The application should support automatic synchronization with a football data provider.

Preferred workflow:

Football API
↓
Scheduled Job
↓
Results Update Service
↓
Database Update
↓
Ranking Recalculation

When implementing cloud infrastructure, prefer:

- AWS Lambda
- Amazon EventBridge
- Amazon RDS PostgreSQL
- Amazon S3
- AWS Amplify

## User Experience Guidelines

- Keep navigation simple.
- Minimize the number of screens.
- Make bet creation intuitive.
- Show current points and ranking clearly.
- Optimize for both desktop and mobile devices.

## Implementation Workflow

For every major task:

1. Implement the smallest working version.
2. Ask the user to test it.
3. Collect feedback.
4. Refine if needed.
5. Move to the next task only after confirmation.

## Spec Mode Instructions

When generating specifications:

- Focus first on MVP functionality.
- Place optional features near the end of tasks.md.
- Clearly separate required features from future enhancements.
- Avoid overengineering.

## Communication Rules

- Ask clarifying questions before implementing scoring rules.
- Ask clarifying questions before implementing tournament logic.
- Never assume business rules that have not been confirmed.
- Explain technical decisions when relevant.
- Suggest improvements, but keep the MVP simple.

## Success Criteria

The first successful version should allow:

1. Creating a bet.
2. Selecting teams totaling exactly 70 points.
3. Saving the bet under a unique alias.
4. Viewing the bet later using the alias.
5. Displaying a ranking based on automatically updated World Cup results.

Everything else is secondary until these goals are achieved.