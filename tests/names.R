library(arabicnames)
yes <- function(x, y, ...) { ok <- same_name(x, y, ...); if (!isTRUE(all(ok))) { print(data.frame(x, y, s = compare_names(x, y, ...))[!ok, ]); stop("should be the same name") } }
no <- function(x, y, ...) { ok <- same_name(x, y, ...); if (any(ok)) { print(data.frame(x, y, s = compare_names(x, y, ...))[ok, ]); stop("should be different names") } }
mohamed <- "\u0645\u062d\u0645\u062f"

yes("Mohamed", c("Mohammed", "Muhammad", "Mohamad", "Mouhamed", "MOHAMMAD", "Mohd", "Mu\u1e25ammad", mohamed))
yes(c("Youssef", "Hussein", "Khadija", "Rachid", "Gamal", "Qasim", "Yacine", "Marouane", "Walid", "Osama"),
    c("Yusuf", "Houcine", "Khadidja", "Rasheed", "Jamal", "Kacem", "Yassin", "Marwan", "Oualid", "Oussama"))
yes(c("Abderrahmane", "Abdel Rahman", "Abd al-Rahman", "Abdurrahman"), "Abdulrahman")
yes(c("Abdallah", "Abd Allah", "Abdellah"), "Abdullah")
yes(c("Salah El Din", "Salaheddine", "Salahuddin", "Slaheddine"), "Salah al-Din")
yes(c("Al-Hassan", "El Hassan", "Elhassan"), "Al Hasan")
no("Mohamed", c("Ahmed", "Mustafa", "Hamed", "Omar", "\u0623\u062d\u0645\u062f"))
no(c("Ali", "Hassan", "Omar", "Karim", "Fatima"), c("Omar", "Hussein", "Amira", "Kamal", "Fathi"))

yes("Mohamed Salah", c("Muhammad Salah", "Mohammed Hamed Salah", paste(mohamed, "\u0635\u0644\u0627\u062d")))
yes("Hassan bin Ali", "Hasan Ali")
yes("\u0639\u0628\u062f \u0627\u0644\u0631\u062d\u0645\u0646 \u0639\u0644\u064a", "Abdelrahman Aly")
yes("\u0635\u0644\u0627\u062d \u0627\u0644\u062f\u064a\u0646 \u062d\u0633\u0646", "Salah Eddine Hassan")
yes("Abu Bakr Hassan", "Aboubakr Hasan")
no("Mohamed Salah", c("Salah Mohamed", "Mohamed Ali", "Ahmed Salah", "John Smith"))
no("Ahmed Hassan", "Ahmad Ali Hasan", whole = TRUE)

stopifnot(identical(compare_names("Omar", NA), NA_real_), identical(compare_names(character(), "Omar"), numeric()),
          compare_names("", "Omar") == 0, compare_names("123", "123") == 0, inherits(try(compare_names(1:3, 1:2), silent = TRUE), "try-error"))
s <- compare_names("Mohamed Salah", "Muhammad Saleh")
stopifnot(s >= 0, s <= 1, all.equal(s, compare_names("Muhammad Saleh", "Mohamed Salah")))

m <- match_names(c("Mohamed Abdelrahman", "Khadija Bennani", NA, "John Smith", "Mohamed Abdelrahman"),
                 c("Yasir Hamdi", "Muhammad Abd al-Rahman", NA, "Khadidja Benani"))
stopifnot(identical(m$row, c(2L, 4L, NA, NA, 2L)), identical(m$match[2], "Khadidja Benani"), is.na(m$similarity[4]))
stopifnot(nrow(match_names(character(), "Omar")) == 0, is.na(match_names("Omar", character())$row))
