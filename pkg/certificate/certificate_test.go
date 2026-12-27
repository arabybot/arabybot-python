package certificate

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"math/big"
	"net"
	"testing"
	"time"
)

// site serves one certificate on a port of this computer and gives its port and the authority behind it.
func site(t *testing.T, name string, from, to time.Time) (port string, roots *x509.CertPool) {
	t.Helper()
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	authority := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{Organization: []string{"Test Authority"}, CommonName: "Root"}, NotBefore: time.Unix(0, 0), NotAfter: time.Now().AddDate(9, 0, 0), IsCA: true, BasicConstraintsValid: true, KeyUsage: x509.KeyUsageCertSign}
	rootDER, err := x509.CreateCertificate(rand.Reader, authority, authority, &key.PublicKey, key)
	if err != nil {
		t.Fatal(err)
	}
	root, _ := x509.ParseCertificate(rootDER)
	leaf := &x509.Certificate{SerialNumber: big.NewInt(2), Subject: pkix.Name{CommonName: name}, DNSNames: []string{name}, NotBefore: from, NotAfter: to, ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}}
	leafDER, err := x509.CreateCertificate(rand.Reader, leaf, root, &key.PublicKey, key)
	if err != nil {
		t.Fatal(err)
	}
	listener, err := tls.Listen("tcp", "127.0.0.1:0", &tls.Config{Certificates: []tls.Certificate{{Certificate: [][]byte{leafDER}, PrivateKey: key}}, MinVersion: tls.VersionTLS12})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = listener.Close() })
	go func() {
		for {
			line, err := listener.Accept()
			if err != nil {
				return
			}
			go func() { _ = line.(*tls.Conn).Handshake(); _ = line.Close() }()
		}
	}()
	roots = x509.NewCertPool()
	roots.AddCert(root)
	_, port, _ = net.SplitHostPort(listener.Addr().String())
	return port, roots
}

func TestLook(t *testing.T) {
	now, ctx := time.Now(), context.Background()
	ends := now.AddDate(0, 0, 40).Truncate(time.Second).UTC()
	port, roots := site(t, "localhost", now.AddDate(0, 0, -5), ends)
	if got := look(ctx, "localhost", port, true, roots); got.State != OK || !got.Ends.Equal(ends) || got.Issuer != "Test Authority" {
		t.Errorf("good: %+v", got)
	}
	if got := look(ctx, "localhost", port, true, x509.NewCertPool()); got.State != Untrusted || !got.Ends.Equal(ends) {
		t.Errorf("unknown authority: %+v", got)
	}
	if got := Look(ctx, "localhost", port, false); got.State != Private {
		t.Errorf("internal address: %+v", got)
	}
	old, oldRoots := site(t, "localhost", now.AddDate(0, 0, -50), now.AddDate(0, 0, -5))
	if got := look(ctx, "localhost", old, true, oldRoots); got.State != Expired || got.Ends.IsZero() {
		t.Errorf("old: %+v", got)
	}
	other, otherRoots := site(t, "shop.example", now.AddDate(0, 0, -5), ends)
	if got := look(ctx, "localhost", other, true, otherRoots); got.State != WrongName {
		t.Errorf("other name: %+v", got)
	}
	closed, _ := net.Listen("tcp", "127.0.0.1:0")
	_, dead, _ := net.SplitHostPort(closed.Addr().String())
	_ = closed.Close()
	if got := look(ctx, "localhost", dead, true, nil); got.State != Silent {
		t.Errorf("closed port: %+v", got)
	}
}

func TestPublic(t *testing.T) {
	for address, want := range map[string]bool{"8.8.8.8:443": true, "[2606:4700::1111]:443": true, "10.1.2.3:443": false, "127.0.0.1:443": false, "192.168.1.1:443": false, "172.16.0.1:443": false, "169.254.169.254:80": false, "100.64.1.1:443": false, "[::1]:443": false, "[fd00::1]:443": false, "[fe80::1]:443": false, "[::ffff:10.0.0.1]:443": false, "0.0.0.0:443": false} {
		if got := public(address) == nil; got != want {
			t.Errorf("%s: %v", address, got)
		}
	}
}
