for i in ubuntu:24.04 debian:13 debian:12 rockylinux:9 alpine:3.23 fedora:latest; do docker run --rm -v $PWD:/w:ro $i sh /w/one.sh 2>&1; done
