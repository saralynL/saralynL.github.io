# saralynL.github.io

An interactive teaching model showing how lactose and glucose affect lac operon expression in *E. coli*. It is a dependency-free static website designed to publish with GitHub Pages.

## Run locally

Open `index.html` in a browser. The site uses plain HTML, CSS, and JavaScript; no installation or build step is needed.

## Publish with GitHub Pages

1. Push the repository to GitHub.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Choose the `main` branch and `/ (root)` folder, then save.

GitHub Pages will publish the site at `https://<your-username>.github.io/<repository-name>/`. A repository named `<your-username>.github.io` is published at `https://<your-username>.github.io/`.

## About the model

The lactose and glucose switches drive a deliberately simplified model: lactose reduces repressor binding, while scarce glucose increases CAP activation. Expression categories are conceptual, not calibrated predictions of real cells; nonfunctional lacY or lacZ alleles show no expression of their respective products.

The merozygote section has its own lactose and glucose switches (independent of the model above) in a bar that stays pinned while scrolling, with live overall expression readouts. It starts with an editable chromosome and can add a plasmid copy with its own genotype (and remove it again, which restores the chromosome-only view); each strand's alleles are edited directly on the strand. Both DNA strands appear in one diagram and follow one shared step-by-step animation; functional CAP or repressor I can visibly move in trans between copies, while promoter/operator alleles act on their own DNA copy. Overall lacZ/lacY expression combines functional output across active copies so a plasmid allele can complement a chromosome mutation. Categories: No expression when no copy makes a functional product (P−, repressor bound, I^s, Z−, Y−); Enhanced when a functional product is made and functional CAP (CAP+ on either copy) can act on the CAP site with glucose off; Low otherwise.
 