---
title: "Bacula tutorial: back up one Linux server to another"
h1: "Bacula step by step: back up a web server to a second server"
description: "Bacula on two Debian 13 servers, from the first package to a tested restore: which lines to change, a nightly job with the database, encryption, and what each error message really means."
answer: "Bacula is four programs: the Director plans the backups, Storage writes them to disk, a small client runs on every server you back up, and bconsole is where you type commands. Install the first three on a backup server and the client on your web server, let both listen on the network, give the Director the client's password, then run one full backup and restore it before you rely on it."
category: "security"
keywords: ["bacula tutorial", "bacula debian 13", "bacula backup linux server", "bacula restore files", "bacula unable to connect to client", "bacula waiting for an appendable volume"]
product: "developers"
related: ["guides/website-backup", "guides/gnupg-php-encrypted-backups", "guides/extend-root-partition-linux", "guides/backup-dns-records", "guides/shared-vs-vps", "glossary/backup", "glossary/vps", "glossary/ssh"]
faq:
  - q: "Is Bacula free?"
    a: "The community edition used here is free software, and Debian, Ubuntu and other systems have it in their own package lists. The company behind it also sells an Enterprise edition with support."
  - q: "Do I need a tape drive?"
    a: "No. Bacula comes from the world of tapes, and its words still show it: a backup file is called a volume, and a group of them a pool. In this guide the volumes are ordinary files in a folder."
  - q: "Can the backup server and the web server be the same machine?"
    a: "It works, but a dead disk or a hacked server then takes the backups along. Put them on a second server, best with another provider or in another data center."
  - q: "Is Bacula too much for one website?"
    a: "Usually, yes. If one site is all you have, daily backups from your host plus a copy on your own computer are simpler. Bacula pays off when you look after several servers and want one schedule, one place to search and one way to restore."
updated: 2026-12-28
---

Bacula's hard part isn't the backup. It is four programs that have to find each other, and Debian installs them so that each one talks only to its own machine. Change the right six lines and it runs every night for years. This guide uses two servers with Debian 13 and Bacula 15.0.3, and we ran every command below on two fresh systems in December 2026.

## Four programs, two servers

| Program | Runs on | What it does |
|---|---|---|
| Director | backup server | keeps the schedule and the list of saved files |
| Storage | backup server | writes the backups to disk |
| Client | each web server | reads the files, and puts them back |
| bconsole | backup server | takes your commands |

{{FIGURE}}

The Director calls the client on port 9102. The client then sends its files **straight to Storage** on port 9103, not through the Director. So each server must reach the other by name, and most first-day errors come from there.

In the examples, `backup.example.com` is the backup server and `web1.example.com` is the web server. Put your own names in their place.

## 1. Install the packages

On the backup server:

```bash
sudo apt install bacula-director bacula-director-sqlite3 bacula-sd bacula-console bacula-fd
```

Write `bacula-director` yourself. With `bacula-director-sqlite3` alone, Debian 13 installs everything except the Director. SQLite keeps the list of files here, which is enough for a few servers. Debian also has packages for PostgreSQL and MariaDB.

On the web server you only need the client:

```bash
sudo apt install bacula-fd
```

## 2. Prepare the backup server

Debian sets the backup folder to `/nonexistent/path/to/file/archive/dir`, so that nobody fills a disk by accident. Make a real one, and let Storage listen on the network:

```bash
sudo install -d -o bacula -g tape -m 750 /srv/bacula
sudo sed -i 's#/nonexistent/path/to/file/archive/dir#/srv/bacula#; s/^\( *SDAddress\).*/\1 = 0.0.0.0/' /etc/bacula/bacula-sd.conf
```

The Director tells each client where Storage is. As installed it says `localhost`, which for the web server means the web server itself. Give it the real name:

```bash
sudo sed -i '/Use a fully qualified name/s/localhost/backup.example.com/' /etc/bacula/bacula-dir.conf
```

## 3. Prepare the web server

The client must listen on the network and obey your Director instead of a local one:

```bash
sudo sed -i 's/web1.example.com-dir/backup.example.com-dir/; s/^\( *FDAddress\).*/\1 = 0.0.0.0/' /etc/bacula/bacula-fd.conf
sudo systemctl restart bacula-fd
sudo grep -m1 Password /etc/bacula/bacula-fd.conf
```

The last line shows the password that Debian made for this client. You need it in the next step. Whoever has it can read every file on the server, so don't send it by chat or email.

In your firewall, open port 9102 on the web server for the backup server only, and port 9103 on the backup server for the web server only.

### Save the database too

A copy of the database's own files, taken while it runs, may not open again. Let the client write a dump first. Save this as `/usr/local/sbin/db-dump.sh`:

```bash
#!/bin/sh
set -e
umask 077
mkdir -p /var/backups/db
mariadb-dump --single-transaction --routines --all-databases > /var/backups/db/all.sql.new
mv /var/backups/db/all.sql.new /var/backups/db/all.sql
```

Then `sudo chmod 755 /usr/local/sbin/db-dump.sh`. `set -e` matters: if the dump fails, the script fails, and Bacula stops the job with a clear error instead of saving yesterday's dump again.

## 4. Describe the backup to the Director

On the backup server, create the folder with `sudo install -d /etc/bacula/conf.d` and write this file as `/etc/bacula/conf.d/web1.conf`:

```
Client {
  Name = web1-fd
  Address = web1.example.com
  Password = "the password from step 3"
  Catalog = MyCatalog
  File Retention = 90 days
  Job Retention = 6 months
  AutoPrune = yes
}
FileSet {
  Name = "web1-files"
  Include {
    Options { Signature = SHA256; Compression = GZIP6 }
    File = /etc
    File = /var/www
    File = /var/backups/db
  }
}
Schedule {
  Name = "nightly"
  Run = Level=Full 1st sun at 02:05
  Run = Level=Differential 2nd-5th sun at 02:05
  Run = Level=Incremental mon-sat at 02:05
}
Pool {
  Name = web1
  Pool Type = Backup
  Label Format = "web1-"
  Maximum Volume Bytes = 10G
  Volume Use Duration = 7 days
  Volume Retention = 90 days
  Maximum Volumes = 60
  AutoPrune = yes
  Recycle = yes
}
Job {
  Name = "web1"
  Type = Backup
  Level = Incremental
  Client = web1-fd
  FileSet = "web1-files"
  Schedule = "nightly"
  Storage = File1
  Pool = web1
  Messages = Standard
  Accurate = yes
  Client Run Before Job = "/usr/local/sbin/db-dump.sh"
  Write Bootstrap = "/var/lib/bacula/web1.bsr"
}
```

The first Sunday of the month saves everything, the other Sundays save what changed since then, and the other nights save what changed since the last backup. The pool never grows past 60 files of 10 GB, so 600 GB. Lower those two numbers to fit your disk.

Now let the Director read the file, check it, and start:

```bash
echo '@/etc/bacula/conf.d/web1.conf' | sudo tee -a /etc/bacula/bacula-dir.conf
sudo chown root:bacula /etc/bacula/conf.d/web1.conf
sudo chmod 640 /etc/bacula/conf.d/web1.conf
sudo bacula-dir -t -c /etc/bacula/bacula-dir.conf
sudo systemctl restart bacula-sd bacula-director
```

`bacula-dir -t` prints nothing when the file is right, and the line number when it isn't.

## 5. Run the first backup

Open `sudo bconsole` and type:

```
run job=web1 level=Full yes
wait
messages
```

The report ends with `Termination: Backup OK`. It also says `with TLS` for each connection: Bacula 15 encrypts the traffic between the servers without any setting.

## 6. Restore it before you trust it

Bring everything back into an empty folder on the web server, next to the real files:

```
restore client=web1-fd fileset=web1-files restoreclient=web1-fd where=/restore select current all done yes
wait
messages
```

Then compare on the web server. No output from `diff` means both are the same:

```bash
sudo diff -r /var/www /restore/var/www
```

In our test the contents, owners, permissions and dates all matched, and so did file names in Arabic. To put a single file back in its place:

```
restore client=web1-fd restoreclient=web1-fd where=/ file="/var/www/site/index.html" yes
```

## 7. Why `Accurate = yes` is in the job

A plain nightly backup looks only at dates: it takes files that changed since the last run. We moved a folder with a report from 2019 into the site and deleted one file, then ran two jobs that differed in this one line:

| | With Accurate | Without |
|---|---|---|
| The moved 2019 report | saved | **missing** |
| The deleted file | stays deleted | comes back |

Files you move or unpack from an archive keep their old dates, so without this line they wait for the next full backup. Accurate compares the whole list of files, which needs some memory on servers with millions of them.

## 8. Encrypt what sits on the backup server

TLS protects the way there, not the files after they arrive. With a key pair on the web server, they are encrypted before they leave it:

```bash
cd /etc/bacula
sudo openssl req -new -x509 -newkey rsa:3072 -nodes -days 7300 -subj "/CN=web1-fd" -keyout web1.key -out web1.cert
sudo openssl req -new -x509 -newkey rsa:3072 -nodes -days 7300 -subj "/CN=master" -keyout master.key -out master.cert
sudo sh -c 'umask 077; cat web1.key web1.cert > web1.pem; cat master.key master.cert > master.pem'
```

Add these lines inside `FileDaemon { … }` in `/etc/bacula/bacula-fd.conf`, then restart `bacula-fd`:

```
  PKI Signatures = yes
  PKI Encryption = yes
  PKI Keypair = "/etc/bacula/web1.pem"
  PKI Master Key = "/etc/bacula/master.cert"
  PKI Cipher = AES256
```

**Move `master.pem` and `master.key` off the server now**, to a password manager or a USB stick. It is the spare key for the day the web server is gone. We tried that day: on another machine without a key, the restore brought back empty files and the error `No private decryption keys have been defined`. With `master.pem` as its `PKI Keypair`, the same machine restored everything.

File names stay readable on the backup server. Only the contents are encrypted.

## 9. If the backup server's list is lost

The Director's list of files is itself a file, and Debian's ready-made job `BackupCatalog` saves it every night. Keep a copy of `/etc/bacula` and of `/var/lib/bacula/web1.bsr` somewhere else as well. With that small `.bsr` file and the volumes you can restore with no Director and no list at all:

```bash
sudo mkdir -p /restore
sudo bextract -c /etc/bacula/bacula-sd.conf -b /var/lib/bacula/web1.bsr FileChgr1-Dev1 /restore
```

## What the error messages mean

- **`Unable to connect to Client … Connection refused`**: the client still listens on 127.0.0.1 (`FDAddress`, step 3), or it isn't running.
- **`Director unable to authenticate with File Daemon`**: the two sides reach each other, but the password or the Director's name in `bacula-fd.conf` differs.
- **`Device "FileChgr1" not in SD Device resources`**: Storage can't use its folder. Check step 2, and that the folder belongs to the user `bacula`.
- **`is waiting for an appendable Volume`**: every volume in the pool is full and none is old enough to be used again. The job doesn't fail, it waits, and the nights after it wait too. Raise `Maximum Volumes`, or shorten `Volume Retention`, and restart the Director.
- **`Bad response to ClientRunBeforeJob`**: your dump script failed. Its own message is a few lines higher in the report.
- **`Unable to connect to Director daemon on localhost:9101`**: the Director isn't running, or was never installed (step 1).

## On ArabyHost

Bacula needs root on both servers, so it is for servers you run yourself, not for shared hosting. On our plans you don't need it: every account is backed up daily, and you restore a file, a database or a mailbox from the panel. What to copy yourself besides that is in [how to back up a website](/en/guides/website-backup/). To encrypt a single backup file from a PHP site, see [GnuPG with PHP](/en/guides/gnupg-php-encrypted-backups/).
