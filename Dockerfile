# syntax=docker/dockerfile:1

FROM ubuntu:26.04

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl git ca-certificates vim sudo \
    && rm -rf /var/lib/apt/lists/*

ENV USER=tester
ENV HOME=/home/${USER}
ENV PATH="${HOME}/.local/bin:${PATH}"
ENV LANG=C.UTF-8

RUN useradd --create-home --user-group --shell /bin/bash ${USER} \
    && printf '%s\n' "${USER} ALL=(ALL) NOPASSWD:ALL" \
        > /etc/sudoers.d/${USER} \
    && chmod 0440 /etc/sudoers.d/${USER}

USER ${USER}

WORKDIR ${HOME}

RUN curl -fsSL https://mise.run | sh

COPY --chown=${USER}:${USER} . ${HOME}/atelier

ARG PROFILE=work-desktop

# Keep the expensive package install in its own layer.
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    --mount=type=cache,target=/home/tester/.cache/mise,mode=0777,sharing=locked \
    mise -E "${PROFILE}" bootstrap \
      --only packages \
      --from ~/atelier \
      --from-dir ~/.dotfiles \
      --yes

# Repos, dotfiles, tools, and hooks reuse the package layer.
RUN --mount=type=cache,target=/home/tester/.cache/mise,mode=0777,sharing=locked \
    mise -E "${PROFILE}" bootstrap \
      --skip packages \
      --from ~/atelier \
      --from-dir ~/.dotfiles \
      --skip services \
      --force-dotfiles \
      --yes

CMD ["bash"]
