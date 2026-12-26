# Long texts

% fresh
% run: bash $TRY/new_project.sh news articles
% cd: news
% env: DJANGO_SETTINGS_MODULE=news.settings

The `arabic` lookup is made for names, titles, cities and other short texts. In the body of an article people search for words, not for
parts of words, and expect `مدرسة` to find `المدرسة`. PostgreSQL has a full-text search with an Arabic stemmer that does this, and
Django supports it. It needs nothing from this package.

```{code-block} python
:caption: articles/models.py

from django.db import models


class Article(models.Model):
    title = models.CharField(max_length=200)
    body = models.TextField()

    def __str__(self):
        return self.title
```

% run: python manage.py makemigrations articles && python manage.py migrate
```pycon
>>> from articles.models import Article
>>> _ = Article.objects.create(title="افتتاح مدرسة", body="افتتحت المحافظة المدرسة الجديدة في القاهرة أمس.")
>>> from django.contrib.postgres.search import SearchQuery, SearchVector
>>> articles = Article.objects.annotate(words=SearchVector("body", config="arabic"))
>>> articles.filter(words=SearchQuery("مدرسة", config="arabic")).count()
1
```

The lookup of this package finds the letters as they stand, wherever they are:

```pycon
>>> Article.objects.filter(body__arabic__contains="المدرسه الجديده").count()
1
>>> Article.objects.filter(body__arabic__contains="الجديده المدرسه").count()
0
>>> articles.filter(words=SearchQuery("الجديدة المدرسة", config="arabic")).count()
1
```

## Both together

Titles are short and bodies are long, so one search can use each tool where it is good:

```pycon
>>> from django.db.models import Q
>>> typed = "مدرسه"
>>> articles.filter(Q(title__arabic__contains=typed) | Q(words=SearchQuery(typed, config="arabic"))).count()
1
```

## Do not mix them in one field

`SearchVector(Arabic("body"), config="arabic")` looks like the best of both and is worse than either. This package writes `ة` as `ه`, and
the stemmer no longer recognises the ending:

```pycon
>>> from arabic_search.lookups import Arabic
>>> mixed = Article.objects.annotate(words=SearchVector(Arabic("body"), config="arabic"))
>>> mixed.filter(words=SearchQuery("مدرسة", config="arabic")).count()
0
```

For large tables, store the vector in a column with an index, as
[Django's documentation](https://docs.djangoproject.com/en/stable/ref/contrib/postgres/search/#performance) describes.
