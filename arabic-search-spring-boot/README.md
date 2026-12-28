# Arabic search that gives the same answer on H2 and PostgreSQL

A small Spring Boot project. `one_spelling` exists in both databases under one name and gives the same key,
so `احمد فؤاد` finds `أحمد فؤاد`, `احمد فواد` and `أَحمد فُؤاد` in the tests and in production.

Run the tests on H2 (Java 17 or later, Maven):

    mvn test

Run the same tests on PostgreSQL 14 or later (use an empty database):

    SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/mydb \
    SPRING_DATASOURCE_USERNAME=me SPRING_DATASOURCE_PASSWORD=... mvn test

The functions are in `src/main/resources/db/vendor/`, one folder per database. Flyway picks the folder.
How it was measured, and what H2 finds without it: https://arabybot.com/reports/arabic-search-h2

MIT licence, ArabyBot, 2026
